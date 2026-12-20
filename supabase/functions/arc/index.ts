// Arc: función de Supabase. Comprueba ella misma quién llama:
//  · la app, con la sesión de la persona; · el reloj de la base de datos, con un secreto; · el calendario del móvil, con un enlace privado.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import ICAL from 'npm:ical.js@2.1.0';
import { add, b64u, feed, icsHost, local, newKeys, pushHost, readIcs, seal, tomorrow, vapid } from './lib.js';

const SITE = 'https://jaumesalom10.github.io', APP = SITE + '/arc/';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: {persistSession: false}});
const cors = {'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin'};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), {status, headers: {...cors, 'Content-Type': 'application/json'}});
// deno-lint-ignore no-explicit-any
type Any = any;

const priv = async (id: string) => (await db.from('arc_private').select('v').eq('id', id).maybeSingle()).data?.v as Any;
async function keys() {
  const k = await priv('vapid'); if (k) return k;
  await db.from('arc_private').upsert({id: 'vapid', v: await newKeys()}, {onConflict: 'id', ignoreDuplicates: true});
  return await priv('vapid');
}
async function rows(user: string, kinds: string[]) {
  const {data, error} = await db.from('arc_items').select('kind,id,body').eq('user_id', user).in('kind', kinds.map(k => 'a3:' + k)).limit(5000); if (error) throw error;
  const o: Any = {}; kinds.forEach(k => o[k] = {}); data.forEach((r: Any) => o[r.kind.slice(3)][r.id] = r.body); return o;
}
const put = (user: string, kind: string, id: string, body: unknown) => db.from('arc_items').upsert({user_id: user, kind: 'a3:' + kind, id, body, updated_at: new Date().toISOString()});

async function readCalendars(user: string, src: Any, tz: string) {
  const urls = (src?.ics || []).slice(0, 5).map((u: string) => icsHost(u)).filter(Boolean) as string[]; if (!urls.length) return null;
  const [today] = local(new Date(), tz), ev: Any[] = []; let bad = 0;
  for (const u of urls) try {
    let r = await fetch(u, {signal: AbortSignal.timeout(15000), redirect: 'manual'}), at = u;
    for (let i = 0; i < 3 && r.status >= 300 && r.status < 400; i++) { const to = icsHost(new URL(r.headers.get('location') || '', at).href); if (!to) throw new Error('destino'); at = to; r = await fetch(at, {signal: AbortSignal.timeout(15000), redirect: 'manual'}); }
    const t = await r.text();
    if (!r.ok || !t.includes('BEGIN:VCALENDAR') || t.length > 8e6) throw new Error('calendario');
    ev.push(...readIcs(ICAL, t, add(today, -35), add(today, 150), tz));
  } catch { bad++; }
  if (bad === urls.length) return {error: true};
  ev.sort((a, b) => (a.d + (a.h || '')).localeCompare(b.d + (b.h || '')));
  const body = {ev, at: Date.now(), bad}; await put(user, 'meta', 'gcal', body); return body;
}
async function push(user: string, msg: {title: string; body: string; url?: string}) {
  const {data} = await db.from('arc_items').select('id,body').eq('user_id', user).eq('kind', 'a3:push'), k = await keys(); let ok = 0; const fail: number[] = [];
  for (const r of (data || []) as Any[]) {
    const s = r.body?.sub; if (!s?.endpoint || !pushHost(s.endpoint)) continue;
    try {
      const res = await fetch(s.endpoint, {method: 'POST', headers: {Authorization: await vapid(s.endpoint, k, APP), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '28800', Urgency: 'high'}, body: await seal(s, JSON.stringify({...msg, url: msg.url || APP + '#calendario'})), signal: AbortSignal.timeout(15000)});
      if (res.ok) ok++; else { fail.push(res.status); if (res.status === 404 || res.status === 410) await db.from('arc_items').delete().eq('user_id', user).eq('kind', 'a3:push').eq('id', r.id); }
      await res.body?.cancel();
    } catch { fail.push(0); }
  }
  return {ok, fail};
}
async function plan(user: string, tz: string, refresh: boolean) {
  const d = await rows(user, ['tasks', 'goals', 'meta']); if (refresh && d.meta.fuentes?.ics?.length) { const c = await readCalendars(user, d.meta.fuentes, tz); if (c && 'ev' in c) d.meta.gcal = c; }
  return tomorrow({tasks: d.tasks, goals: d.goals, plan: d.meta.plan, gcal: d.meta.gcal}, local(new Date(), tz)[0]);
}
const zone = (z: unknown) => { try { new Intl.DateTimeFormat('es', {timeZone: String(z)}); return z ? String(z) : 'Europe/Madrid'; } catch { return 'Europe/Madrid'; } };

async function nightly() {
  const {data} = await db.from('arc_items').select('user_id,body').eq('kind', 'a3:meta').eq('id', 'aviso'); let sent = 0;
  for (const r of (data || []) as Any[]) {
    const a = r.body || {}; if (!a.on || !/^\d\d:\d\d$/.test(a.h || '')) continue;
    const tz = zone(a.tz), [d, h] = local(new Date(), tz), m = (x: string) => +x.slice(0, 2) * 60 + +x.slice(3), late = m(h) - m(a.h); if (late < 0 || late > 90) continue;
    const id = 'aviso:' + r.user_id; if ((await priv(id))?.d === d) continue;
    await db.from('arc_private').upsert({id, v: {d}});
    const p = await push(r.user_id, await plan(r.user_id, tz, true)); if (p.ok) sent++; else if (p.fail.length) await db.from('arc_private').upsert({id, v: {d: '', fail: p.fail}});
  }
  return sent;
}

Deno.serve(async req => {
  try {
    if (req.method === 'OPTIONS') return new Response(null, {headers: cors});
    const url = new URL(req.url);
    if (req.method === 'GET') {
      const t = url.searchParams.get('cal') || ''; if (!/^[\w-]{30,80}$/.test(t)) return new Response('No encontrado', {status: 404});
      const {data} = await db.from('arc_items').select('user_id').eq('kind', 'a3:meta').eq('id', 'salida').eq('body->>t', t).maybeSingle(); if (!data) return new Response('No encontrado', {status: 404});
      const d = await rows(data.user_id, ['tasks', 'goals', 'meta']);
      return new Response(feed({tasks: d.tasks, goals: d.goals, plan: d.meta.plan}), {headers: {'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'private, max-age=900'}});
    }
    if (req.method !== 'POST') return json({error: 'método'}, 405);
    const cron = req.headers.get('x-arc-cron');
    if (cron) { const s = (await priv('cron'))?.s; if (!s || s.length !== cron.length || s !== cron) return json({error: 'no'}, 401); return json({sent: await nightly()}); }
    const {data: {user}} = await db.auth.getUser((req.headers.get('authorization') || '').replace(/^Bearer /, '')); if (!user) return json({error: 'sesión'}, 401);
    const q = await req.json().catch(() => ({})) as Any, d = await rows(user.id, ['meta']), tz = zone(q.tz || d.meta.aviso?.tz);
    if (q.a === 'clave') return json({pub: (await keys()).pub});
    if (q.a === 'prueba') return json(await push(user.id, await plan(user.id, tz, false)));
    if (q.a === 'calendario') { const c = await readCalendars(user.id, d.meta.fuentes, tz); return !c ? json({error: 'enlace'}, 400) : 'error' in c ? json({error: 'lectura'}, 502) : json({n: c.ev.length, bad: c.bad}); }
    if (q.a === 'salida') { const t = d.meta.salida?.t && !q.nuevo ? d.meta.salida.t : b64u(crypto.getRandomValues(new Uint8Array(32))); if (t !== d.meta.salida?.t) await put(user.id, 'meta', 'salida', {t}); return json({t}); }
    return json({error: 'acción'}, 400);
  } catch (e) { console.error(e instanceof Error ? e.message : 'error'); return json({error: 'servidor'}, 500); }
});
