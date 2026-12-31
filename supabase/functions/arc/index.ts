// Arc: función de Supabase. Comprueba ella misma quién llama:
//  · la app, con la sesión de la persona; · el reloj de la base de datos, con un secreto; · el calendario del móvil, con un enlace privado;
//  · los widgets del iPhone, con otro enlace privado (arc_private widget:<usuario>).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import ICAL from 'npm:ical.js@2.1.0';
import { add, b64u, closing, dow, feed, icsHost, local, mon, morning, newKeys, night, pushHost, readIcs, recovery, seal, sessions, vapid } from './lib.js';
import { COLOR, consejo, molLista } from './consejo.js';

import { csv, dirQuery, readDirs, readCartera, sheetTabs, GARMIN, INTERVALS, KEYS, garminActs, garminUrls, jwt, keepDays, keepList, readGarmin, readGarminActs, readIntervals, readIntervalsActs, readLetterboxd, rend } from './conectores.js';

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
// Aviso de la noche (lo que queda y lo de mañana) o de la mañana (el día, el sueño y la recuperación).
async function plan(user: string, tz: string, refresh: boolean, man = false) {
  const d = await rows(user, ['tasks', 'goals', 'meta', 'days', 'bd', 'reviews']); if (refresh && d.meta.fuentes?.ics?.length) { const c = await readCalendars(user, d.meta.fuentes, tz); if (c && 'ev' in c) d.meta.gcal = c; }
  const m = (man ? morning : closing)(d, local(new Date(), tz)[0]); return {...m, url: APP + m.url};
}
/* ---------- Conectores: la clave vive en arc_private y nunca vuelve a la app ---------- */
class Bad extends Error {}
const cid = (c: string, user: string) => `con:${c}:${user}`;
async function ask(url: string, headers: Record<string, string>, post = false) {
  const r = await fetch(url, {method: post ? 'POST' : 'GET', headers, redirect: 'error', signal: AbortSignal.timeout(25000)}), t = await r.text();
  if (r.status === 401 || r.status === 403) throw new Bad('clave'); if (!r.ok) throw new Error('estado ' + r.status); return t;
}
async function garmin(v: Any, user: string, old: Any, today: string) {
  if (!v.tok || v.exp < Date.now() + 6e5) { const j = jwt(await ask(GARMIN + '/personalapitoken-service/personal-api/personal-api-key/token', {Authorization: 'ApiKey ' + v.key, Accept: '*/*'}, true)); if (!j) throw new Error('token'); Object.assign(v, j, {exp: j.exp || Date.now() + 72e6}); await db.from('arc_private').upsert({id: cid('garmin', user), v}); }
  const get = async (p: string) => { try { return JSON.parse(await ask(GARMIN + p, {Authorization: 'Bearer ' + v.tok, Accept: 'application/json'}) || 'null'); } catch (e) { if (e instanceof Bad) { v.tok = null; throw e; } console.warn('garmin', p.split('?')[0].slice(0, 60), e instanceof Error ? e.message : ''); return null; } };
  let days: Any = {}, any = false; const first = !old?.days, win = first ? [[-89, -60], [-59, -30], [-29, 0]] : [[-6, 0]];
  for (const [a, b] of win) { const u = garminUrls(add(today, a), add(today, b)), [sum, sleep, hrv] = await Promise.all([get(u.sum), get(u.sleep), get(u.hrv)]); any = any || !!(sum || sleep || hrv); days = {...days, ...readGarmin({sum, sleep, hrv})}; }
  const raw = await get(garminActs(add(today, first ? -180 : -21), today, 0)); if (!any && !raw) throw new Error('sin datos');
  return {days: keepDays(old?.days, days, today), acts: keepList(old?.acts, readGarminActs(raw), 500, 't')};
}
async function intervals(v: Any, _u: string, old: Any, today: string) {
  const h = {Authorization: 'Basic ' + btoa('API_KEY:' + v.key), Accept: 'application/json'}, from = add(today, old?.days ? -21 : -180), q = `?oldest=${from}&newest=${today}`;
  const [w, a] = await Promise.all([ask(INTERVALS + '/wellness' + q, h), ask(INTERVALS + '/activities' + q, h)]);
  return {days: keepDays(old?.days, readIntervals(JSON.parse(w)), today), acts: keepList(old?.acts, readIntervalsActs(JSON.parse(a)), 500, 't')};
}
async function letterboxd(v: Any, _u: string, old: Any) {
  const r = await fetch(`https://letterboxd.com/${v.key}/rss/`, {headers: {Accept: 'application/rss+xml, text/xml', 'User-Agent': 'Arc/1.0 (personal RSS reader)'}, signal: AbortSignal.timeout(20000)}), t = await r.text();
  if (r.status === 404) throw new Bad('usuario'); if (!r.ok || !t.includes('<rss')) throw new Error('estado ' + r.status); const prev = (old?.user === v.key ? old?.f : []) || [], now = readLetterboxd(t) as Any[];
  for (const f of now) f.dir = prev.find((x: Any) => x.id === f.id)?.dir; const miss = [...new Set(now.filter(f => f.m && !f.dir).map(f => f.m))];
  if (miss.length) try { const w = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(dirQuery(miss)), {headers: {Accept: 'application/sparql-results+json', 'User-Agent': 'Arc/1.0 (https://github.com/jaumesalom10/arc; personal film diary)'}, signal: AbortSignal.timeout(15000)}); if (!w.ok) throw new Error('estado ' + w.status); const d = readDirs(await w.json()) as Any; for (const f of now) f.dir = f.dir || d[f.m]; } catch (e) { console.warn('wikidata', e instanceof Error ? e.message : ''); }
  return {user: v.key, f: keepList(prev, now, 1500, 'd')};
}
// La hoja tiene que estar compartida con enlace de lector; si pide iniciar sesión, es privada.
async function page(url: string) {
  for (let i = 0; i < 4; i++) {
    const u = new URL(url); if (u.protocol !== 'https:' || !/^(docs\.google\.com|[\w-]+\.googleusercontent\.com)$/.test(u.hostname)) throw new Bad('privada');
    const r = await fetch(url, {redirect: 'manual', signal: AbortSignal.timeout(25000)}); if (r.status >= 300 && r.status < 400) { await r.body?.cancel(); url = new URL(r.headers.get('location') || '', url).href; continue; }
    const t = await r.text(); if ([401, 403, 404, 410].includes(r.status)) throw new Bad('privada'); if (!r.ok) throw new Error('estado ' + r.status); return t;
  }
  throw new Error('saltos');
}
async function hoja(v: Any, user: string, _old: Any, today: string) {
  const b = `https://docs.google.com/spreadsheets/d/${v.key}`, tabs = sheetTabs(await page(b + '/htmlview')) as Any, get = async (n: string) => tabs[n] == null ? null : csv(await page(`${b}/export?format=csv&gid=${tabs[n]}`));
  if (tabs.Cartera == null) throw new Bad('tabla');
  const [c, d, r] = await Promise.all([get('Cartera'), get('Dividendos').catch(() => null), get('Resumen').catch(() => null)]), k = readCartera(c, d, r) as Any; if (!k) throw new Bad('tabla');
  const tot = Math.round(((k.V || k.pos.reduce((a: number, p: Any) => a + p.val, 0)) + k.cash) * 100) / 100, M = (await rows(user, ['meta'])).meta, val = M.valor, base = Object.entries(val?.r || {}).sort().at(-1)?.[1] as number ?? 100;
  await put(user, 'meta', 'cartera', {...k, at: Date.now()}); await put(user, 'meta', 'valor', {...val, d: {...val?.d, [today]: tot}, r: {...val?.r, [today]: Math.round(base * rend(M.cartera, k) * 1e4) / 1e4}}); return {n: k.pos.length, tot};
}
const CON: Any = {hoja, garmin, intervals, letterboxd};
async function syncOne(user: string, c: string, v: Any, tz: string) {
  const old = (await db.from('arc_items').select('body').eq('user_id', user).eq('kind', 'a3:meta').eq('id', c).maybeSingle()).data?.body as Any, [today] = local(new Date(), tz);
  const body = {...await CON[c](v, user, old, today), at: Date.now(), err: null}; await put(user, 'meta', c, body); return {dias: Object.keys(body.days || {}).length, entrenos: body.acts?.length || 0, pelis: body.f?.length || 0, n: body.n || 0, tot: body.tot || 0};
}
async function syncAll(user: string, tz: string, every: number, only?: string[]) {
  const {data} = await db.from('arc_private').select('id,v').in('id', Object.keys(CON).map(c => cid(c, user))), out: Any = {};
  for (const r of (data || []) as Any[]) {
    const c = r.id.split(':')[1]; if (only && !only.includes(c)) continue; if (Date.now() - (r.v.last || 0) < every) continue;
    r.v.last = Date.now(); await db.from('arc_private').upsert({id: r.id, v: r.v});
    try { out[c] = await syncOne(user, c, r.v, tz); }
    catch (e) { out[c] = {error: e instanceof Bad ? e.message : 'servicio'}; console.warn(c, e instanceof Error ? e.message : ''); const m = (await db.from('arc_items').select('body').eq('user_id', user).eq('kind', 'a3:meta').eq('id', c).maybeSingle()).data?.body as Any; if (m) await put(user, 'meta', c, {...m, err: out[c].error}); }
  }
  return out;
}
async function background() {
  const {data} = await db.from('arc_private').select('id').like('id', 'con:%'); const users = [...new Set((data || []).map((r: Any) => r.id.split(':')[2]))] as string[];
  for (const u of users) { const a = (await db.from('arc_items').select('body').eq('user_id', u).eq('kind', 'a3:meta').eq('id', 'aviso').maybeSingle()).data?.body as Any; await syncAll(u, zone(a?.tz), 108e5); }
}
const zone = (z: unknown) => { try { new Intl.DateTimeFormat('es', {timeZone: String(z)}); return z ? String(z) : 'Europe/Madrid'; } catch { return 'Europe/Madrid'; } };

// Revisión semanal: domingo a las 21:00 (hora de la persona), un aviso con cómo ha ido y que abre las tres prioridades.
async function sunday(user: string, tz: string) {
  const [d, h] = local(new Date(), tz); if (dow(d) !== 6 || h < '21:00' || h > '22:30') return 0;
  const id = 'revision:' + user; if ((await priv(id))?.d === d) return 0;
  await db.from('arc_private').upsert({id, v: {d}});
  const all = await rows(user, ['goals', 'reviews']), g = Object.values(all.goals).filter((x: Any) => !x.done && x.min) as Any[], m = mon(d), pr = (k: string) => ((all.reviews[k]?.pr || []) as Any[]).filter(x => x?.t);
  if (!g.length) return 0;
  const low = g.filter(x => x.wk?.[add(m, -7)] === false), P = pr(m), body = [`Esta semana: ${g.filter(x => x.wk?.[m] === true).length} de ${g.length} mínimos marcados en Arc${P.length ? ` y ${P.filter(x => x.ok).length} de ${P.length} prioridades` : ''}.`, pr(add(d, 1)).length ? 'Las prioridades de la semana que viene ya están puestas.' : 'Elige las tres prioridades de la semana que viene.', ...(low.length ? [`La semana pasada quedaste por debajo en: ${low.map(x => x.name).slice(0, 3).join('; ')}.`] : [])].join('\n');
  const p = await push(user, {title: 'Revisión del domingo', body, url: APP + '#prioridades'}); if (!p.ok && p.fail.length) await db.from('arc_private').upsert({id, v: {d: '', fail: p.fail}});
  return p.ok ? 1 : 0;
}
// Aviso de la mañana: espera la noche del Amazfit una hora y luego vale la del Garmin, hasta tres horas. Mientras, pregunta cada 20 minutos.
async function early(user: string, a: Any, tz: string) {
  if (!a.on || a.man === false) return 0; const [d, h] = local(new Date(), tz), m = (x: string) => +x.slice(0, 2) * 60 + +x.slice(3), late = m(h) - m(/^\d\d:\d\d$/.test(a.m || '') ? a.m : '08:00'); if (late < 0 || late > 240) return 0;
  const id = 'manana:' + user; if ((await priv(id))?.d === d) return 0;
  const has = async () => { const x = (await rows(user, ['meta'])).meta; return !(x.garmin || x.intervals) || !!x.intervals?.days?.[d]?.h || ((!x.intervals || late >= 60) && !!night(x, d)(d).h); };
  if (late < 180 && !(await has())) { await syncAll(user, tz, 12e5, ['garmin', 'intervals']); if (!(await has())) return 0; }
  await db.from('arc_private').upsert({id, v: {d}});
  const p = await push(user, await plan(user, tz, true, true)); if (!p.ok && p.fail.length) await db.from('arc_private').upsert({id, v: {d: '', fail: p.fail}});
  return p.ok ? 1 : 0;
}
async function nightly() {
  const {data} = await db.from('arc_items').select('user_id,body').eq('kind', 'a3:meta').eq('id', 'aviso'); let sent = 0;
  for (const r of (data || []) as Any[]) {
    if (r.body?.rev !== false) sent += await sunday(r.user_id, zone(r.body?.tz)).catch(e => { console.error('domingo', e?.message); return 0; });
    const a = r.body || {}; sent += await early(r.user_id, a, zone(a.tz)).catch(e => { console.error('mañana', e?.message); return 0; }); if (!a.on || !/^\d\d:\d\d$/.test(a.h || '')) continue;
    const tz = zone(a.tz), [d, h] = local(new Date(), tz), m = (x: string) => +x.slice(0, 2) * 60 + +x.slice(3), late = m(h) - m(a.h); if (late < 0 || late > 90) continue;
    const id = 'aviso:' + r.user_id; if ((await priv(id))?.d === d) continue;
    await db.from('arc_private').upsert({id, v: {d}});
    const p = await push(r.user_id, await plan(r.user_id, tz, true)); if (p.ok) sent++; else if (p.fail.length) await db.from('arc_private').upsert({id, v: {d: '', fail: p.fail}});
  }
  return sent;
}

/* ---------- Widgets del iPhone: leen un resumen y marcan tareas y entrenos del plan con su propio enlace privado ---------- */
const wjson = (o: unknown, status = 200) => new Response(JSON.stringify(o), {status, headers: {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'}});
// Un entreno del plan cuenta como hecho solo si Garmin o Strava tienen uno de su tipo ese día (carrera 20 min, fuerza 8 min).
const fits = (s: Any, a: Any) => s.k === 'run' ? a.k === 'Run' && a.s >= 1200 : /WeightTraining|HighIntensity|Workout|Crossfit/i.test(a.k || '') && a.s >= 480;
async function widget(req: Request, t: string) {
  if (!/^[\w-]{30,80}$/.test(t)) return wjson({error: 'no'}, 404);
  const {data: w} = await db.from('arc_private').select('id').like('id', 'widget:%').eq('v->>t', t).maybeSingle(); if (!w) return wjson({error: 'no'}, 404);
  const user = String(w.id).slice(7), one = async (kind: string, id: string) => (await db.from('arc_items').select('body').eq('user_id', user).eq('kind', 'a3:' + kind).eq('id', id).maybeSingle()).data?.body as Any;
  if (req.method === 'POST') {
    const q = await req.json().catch(() => ({})) as Any;
    if (q.plan) {
      const key = String(q.plan), p = await one('meta', 'plan');
      if (!/^\d{4}-\d\d-\d\d-\d{1,2}$/.test(key) || !p?.weeks?.find((x: Any) => x.m === key.slice(0, 10))?.s?.[+key.slice(11)]) return wjson({error: 'sesión'}, 404);
      const ok = {...p.ok}; if (q.undo) delete ok[key]; else ok[key] = true;
      await put(user, 'meta', 'plan', {...p, ok}); return wjson({ok: true, plan: key, done: !q.undo});
    }
    // Prioridad de la semana: reviews/<lunes>.pr[i].ok
    if (q.prio != null) {
      const m = String(q.mon || ''), i = +q.prio, r = /^\d{4}-\d\d-\d\d$/.test(m) ? await one('reviews', m) : null; if (!r?.pr?.[i]) return wjson({error: 'prioridad'}, 404);
      await put(user, 'reviews', m, {...r, pr: r.pr.map((x: Any, j: number) => j === i ? {...x, ok: !q.undo} : x)}); return wjson({ok: true, prio: i, done: !q.undo});
    }
    // Mínimo hecho a mano (inglés o TFG): days/<fecha>.h[id], como la casilla de la app.
    if (q.hab) {
      const h = String(q.hab), dd = String(q.d || ''); if (!['ingles', 'tfg'].includes(h) || !/^\d{4}-\d\d-\d\d$/.test(dd)) return wjson({error: 'mínimo'}, 400);
      const x = await one('days', dd) || {}; await put(user, 'days', dd, {...x, h: {...x.h, [h]: !q.undo}}); return wjson({ok: true, hab: h, done: !q.undo});
    }
    // Suplemento del día: bd/cuerpo-supl.on[fecha][id], como la casilla de Cuerpo.
    if (q.supl) {
      const i = String(q.supl), dd = String(q.d || ''), b = await one('bd', 'cuerpo-supl'); if (!/^\d{4}-\d\d-\d\d$/.test(dd) || !b?.items?.some((x: Any) => x.id === i)) return wjson({error: 'suplemento'}, 404);
      await put(user, 'bd', 'cuerpo-supl', {...b, on: {...b.on, [dd]: {...b.on?.[dd], [i]: !q.undo}}}); return wjson({ok: true, supl: i, done: !q.undo});
    }
    const id = String(q.done || ''), b = await one('tasks', id); if (!b) return wjson({error: 'tarea'}, 404);
    if (b.rep?.length) return wjson({error: 'repetida'}, 400);
    await put(user, 'tasks', id, {...b, done: !q.undo, at: Date.now()}); return wjson({ok: true, id, done: !q.undo});
  }
  if (req.method !== 'GET') return wjson({error: 'método'}, 405);
  const d = await rows(user, ['tasks', 'goals', 'meta', 'days', 'reviews', 'bd']), tz = zone(d.meta.aviso?.tz), [today, hora] = local(new Date(), tz), m0 = mon(today);
  const tasks = Object.entries(d.tasks as Record<string, Any>).map(([id, x]) => ({id, text: String(x.text || ''), date: x.date || null, time: x.time || null, top: !!x.top, rep: x.rep?.length ? x.rep : null, from: x.from || null, done: !!x.done}))
    .filter(x => x.rep ? true : !!x.date && x.date >= add(today, -14) && x.date <= add(today, 14)).sort((a, b) => ((a.date || '') + (a.time || '99')).localeCompare((b.date || '') + (b.time || '99'))).slice(0, 80);
  const goals = Object.entries(d.goals as Record<string, Any>).filter(([, g]) => !g.done).map(([id, g]) => ({id, amb: g.amb || '', min: g.min || '', ord: g.ord || 9, wk: g.wk || {}}));
  const all = [...(d.meta.garmin?.acts || []), ...(d.meta.intervals?.acts || []), ...(d.meta.strava?.acts || [])].filter((a: Any) => typeof a?.t === 'string' && a.s > 0), seen = new Set<string>();
  const acts = all.filter((a: Any) => a.t >= add(today, -21)).filter((a: Any) => { const k = a.t.slice(0, 16); if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a: Any, b: Any) => b.t.localeCompare(a.t)).slice(0, 40).map((a: Any) => ({t: a.t, k: a.k, s: a.s, d: a.d || 0}));
  const p = d.meta.plan as Any, plan: Any[] = [];
  for (const wk of p?.weeks || []) (wk.s || []).forEach((s: Any, i: number) => {
    const key = wk.m + '-' + i, date = p.mv?.[key] || add(wk.m, s.d); if (date < (m0 < add(today, -1) ? m0 : add(today, -1)) || date > add(today, 7)) return;
    plan.push({key, n: String(s.n || 'Entreno'), k: s.k === 'gym' ? 'gym' : 'run', km: s.km || null, min: s.min || null, date, done: !!p.ok?.[key], auto: acts.some((a: Any) => a.t.slice(0, 10) === date && fits(s, a)), race: !!s.race});
  });
  plan.sort((a, b) => a.date.localeCompare(b.date));
  // Semáforo de hoy, el mismo del aviso de la mañana: color, por qué y qué cambiar de cada sesión.
  let luz: Any = null; try {
    const rec = recovery(d, today); if (rec) { const run = sessions(p, today), mol = molLista(d.days?.[today]?.mol), C = run.map((s: Any) => ({key: s.key, ...consejo(s, rec.g, mol)})), g = Math.max(rec.g, ...C.map((c: Any) => c.g));
      luz = {g, c: COLOR[g], why: [...rec.why, ...mol.map((x: Any) => `${x.n > 1 ? 'te duele' : 'te molesta'} ${x.t}`)].slice(0, 3), s: C.map((c: Any) => ({key: c.key, g: c.g, t: c.t})), sleep: rec.h || null}; }
  } catch (e) { console.warn('widget luz', e instanceof Error ? e.message : ''); }
  // Preparación para la maratón, como «Tu preparación» de la pestaña Plan: km y tiradas largas de 10 semanas contra lo que pide el plan.
  let prepa: Any = null; try {
    if (p?.date && p.date >= today && p.km >= 15 && p.weeks?.length) {
      const L = p.weeks.flatMap((w: Any) => w.s.map((s: Any, i: number) => ({k: s.k, km: +s.km || 0, d: p.mv?.[w.m + '-' + i] || add(w.m, s.d)}))).filter((s: Any) => s.k === 'run' && s.km && s.d < p.date);
      // Como acts() de la app: Strava, más lo de Garmin (o Intervals) y su historia que no coincida a 12 min con una de Strava.
      const T = (x: Any) => Date.parse(String(x.t).slice(0, 16) + 'Z'), sv = (d.meta.strava?.acts || []) as Any[], gs = d.meta.garmin?.acts ? d.meta.garmin : d.meta.intervals, gl = [...(gs?.acts || []), ...(d.meta.garmin?.acts ? (d.meta.historia?.acts || []).filter((x: Any) => !gs.acts.some((y: Any) => y.id === x.id)) : [])];
      const R = [...sv, ...gl.filter((x: Any) => x?.t && !sv.some(y => y?.t && Math.abs(T(y) - T(x)) <= 72e4))].filter((a: Any) => typeof a?.t === 'string' && /Run/.test(a.k || '') && a.d > 0).map((a: Any) => ({km: a.d, d: a.t.slice(0, 10)}));
      const mide = (l: Any[], dd: string) => { const x = l.filter(s => s.d <= dd && s.d > add(dd, -70)).map(s => s.km).sort((a, b) => b - a), top = x.slice(0, 3); return {km: x.reduce((a, b) => a + b, 0), lg: top.reduce((a, b) => a + b, 0)}; };
      const F = mide(L, p.date), ini = p.weeks[0].m;
      if (F.km) { const nota = (x: Any) => 100 * (2 / 3 * Math.min(1, x.km / F.km) + 1 / 3 * Math.min(1, x.lg / F.lg)); prepa = {v: Math.round(nota(mide(R, today))), e: Math.round(nota(mide([...R.filter(s => s.d < ini), ...L.filter((s: Any) => s.d < today)], today))), date: p.date, km: p.km}; }
    }
  } catch (e) { console.warn('widget prepa', e instanceof Error ? e.message : ''); }
  const prios = ((d.reviews?.[m0]?.pr || []) as Any[]).slice(0, 3).map((x: Any) => ({t: String(x.t || ''), ok: !!x.ok}));
  const hab: Any = {}; for (let i = 0; i < 7; i++) { const dd = add(m0, i), h = d.days?.[dd]?.h; if (h?.ingles || h?.tfg) hab[dd] = {ingles: !!h.ingles, tfg: !!h.tfg}; }
  // Mi día: suplementos, sueño, inglés/TFG y sesiones del plan de las últimas 13 semanas, para el anillo, las rachas y la cuadrícula.
  let dia: Any = null; try {
    const S = d.bd?.['cuerpo-supl'] || {}, nf = night(d.meta || {}, today), N = 91, on: Any = {}, sleep: Any = {}, h: Any = {}, ses: Any = {};
    for (let i = 0; i < N; i++) { const dd = add(today, -i), o = S.on?.[dd], x = d.days?.[dd]?.h, z = nf(dd).h;
      if (o && Object.values(o).some(Boolean)) on[dd] = Object.fromEntries(Object.entries(o).filter(([, v]) => v).map(([k]) => [k, true]));
      if (z) sleep[dd] = Math.round(z * 10) / 10; if (x?.ingles || x?.tfg) h[dd] = {ingles: !!x.ingles, tfg: !!x.tfg}; }
    for (const wk of p?.weeks || []) (wk.s || []).forEach((s: Any, i: number) => { const key = wk.m + '-' + i, date = p.mv?.[key] || add(wk.m, s.d); if (date > add(today, 1) || date <= add(today, -N)) return;
      const ok = !!p.ok?.[key] || all.some((a: Any) => a.t.slice(0, 10) === date && fits(s, a)), c = ses[date] || [0, 0]; ses[date] = [c[0] + (ok ? 1 : 0), c[1] + 1]; });
    dia = {supl: (S.items || []).slice(0, 8).map((x: Any) => ({id: String(x.id), t: String(x.t || '')})), on, sleep, h, ses};
  } catch (e) { console.warn('widget dia', e instanceof Error ? e.message : ''); }
  return wjson({today, hora, tz, tasks, goals, acts, plan: plan.slice(0, 24), luz, prepa, prios, mon: m0, hab, dia});
}

Deno.serve(async req => {
  try {
    if (req.method === 'OPTIONS') return new Response(null, {headers: cors});
    const url = new URL(req.url);
    if (url.searchParams.has('w')) return await widget(req, url.searchParams.get('w') || '');
    if (req.method === 'GET') {
      const t = url.searchParams.get('cal') || ''; if (!/^[\w-]{30,80}$/.test(t)) return new Response('No encontrado', {status: 404});
      const {data} = await db.from('arc_items').select('user_id').eq('kind', 'a3:meta').eq('id', 'salida').eq('body->>t', t).maybeSingle(); if (!data) return new Response('No encontrado', {status: 404});
      const d = await rows(data.user_id, ['tasks', 'goals', 'meta']);
      return new Response(feed({tasks: d.tasks, goals: d.goals, plan: d.meta.plan}), {headers: {'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'private, max-age=900'}});
    }
    if (req.method !== 'POST') return json({error: 'método'}, 405);
    const cron = req.headers.get('x-arc-cron');
    if (cron) { const s = (await priv('cron'))?.s; if (!s || s.length !== cron.length || s !== cron) return json({error: 'no'}, 401); const sent = await nightly(); await background().catch(e => console.error(e?.message)); return json({sent}); }
    const {data: {user}} = await db.auth.getUser((req.headers.get('authorization') || '').replace(/^Bearer /, '')); if (!user) return json({error: 'sesión'}, 401);
    const q = await req.json().catch(() => ({})) as Any, d = await rows(user.id, ['meta']), tz = zone(q.tz || d.meta.aviso?.tz);
    if (q.a === 'clave') return json({pub: (await keys()).pub});
    if (q.a === 'prueba') return json(await push(user.id, await plan(user.id, tz, false, q.q === 'm')));
    if (q.a === 'calendario') { const c = await readCalendars(user.id, d.meta.fuentes, tz); return !c ? json({error: 'enlace'}, 400) : 'error' in c ? json({error: 'lectura'}, 502) : json({n: c.ev.length, bad: c.bad}); }
    if (q.a === 'conectar') {
      const key = Object.hasOwn(KEYS, q.c) ? (KEYS as Any)[q.c](String(q.k || '').trim()) : null; if (!key) return json({error: 'formato'}, 400);
      const v = {key, last: Date.now()}; try { const n = await syncOne(user.id, q.c, v, tz); await db.from('arc_private').upsert({id: cid(q.c, user.id), v}); return json(n); } catch (e) { await db.from('arc_private').delete().eq('id', cid(q.c, user.id)); console.warn(q.c, e instanceof Error ? e.message : ''); return json({error: e instanceof Bad ? e.message : 'servicio'}, 502); }
    }
    if (q.a === 'desconectar' && Object.hasOwn(KEYS, q.c)) { await db.from('arc_private').delete().eq('id', cid(q.c, user.id)); await db.from('arc_items').delete().eq('user_id', user.id).eq('kind', 'a3:meta').eq('id', q.c); return json({ok: true}); }
    if (q.a === 'sincronizar') return json(await syncAll(user.id, tz, q.ya ? 6e4 : 18e5));
    if (q.a === 'salida') { const t = d.meta.salida?.t && !q.nuevo ? d.meta.salida.t : b64u(crypto.getRandomValues(new Uint8Array(32))); if (t !== d.meta.salida?.t) await put(user.id, 'meta', 'salida', {t}); return json({t}); }
    return json({error: 'acción'}, 400);
  } catch (e) { console.error(e instanceof Error ? e.message : 'error'); return json({error: 'servidor'}, 500); }
});
