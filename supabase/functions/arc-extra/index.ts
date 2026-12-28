// Arc: piezas sueltas, aparte de la función `arc` para no tocar avisos, calendario ni widgets.
//  · ?v=<enlace privado>: apunta lo dictado desde un atajo del iPhone (arc_private voz:<usuario>). Solo escribe tareas, no enseña nada.
//  · con la sesión de la persona: {a:'voz'} da ese enlace e {a:'indices'} trae los cierres del S&P 500 y del MSCI World; {a:'dividendos'}, lo repartido por cada empresa.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { apuntes } from './texto.js';

const SITE = 'https://jaumesalom10.github.io';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: {persistSession: false}});
const cors = {'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin'};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), {status, headers: {...cors, 'Content-Type': 'application/json'}});
const dice = (t: string, status = 200) => new Response(t, {status, headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store'}});
// deno-lint-ignore no-explicit-any
type Any = any;

const meta = async (user: string, id: string) => (await db.from('arc_items').select('body').eq('user_id', user).eq('kind', 'a3:meta').eq('id', id).maybeSingle()).data?.body as Any;
const guardar = async (user: string, kind: string, id: string, body: unknown) => { const {error} = await db.from('arc_items').upsert({user_id: user, kind: 'a3:' + kind, id, body, updated_at: new Date().toISOString()}); if (error) throw error; };
const local = (tz: string) => { let z = 'Europe/Madrid'; try { new Intl.DateTimeFormat('es', {timeZone: tz}); z = tz; } catch { /* zona rara: Madrid */ } const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(new Date()).map(x => [x.type, x.value])); return [`${p.year}-${p.month}-${p.day}`, `${p.hour}:${p.minute}`]; };
const nuevo = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const DL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'], ML = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function cuando(x: Any, hoy: string) {
  const h = x.time ? ` a las ${x.time}` : ''; if (x.rep) return (x.rep.length === 7 ? 'cada día' : 'cada ' + x.rep.map((i: number) => DL[i]).join(', ').replace(/, ([^,]*)$/, ' y $1')) + h;
  const d = new Date(x.date + 'T12:00:00Z'), n = Math.round((+d - +new Date(hoy + 'T12:00:00Z')) / 864e5); return (n === 0 ? 'hoy' : n === 1 ? 'mañana' : `el ${DL[(d.getUTCDay() + 6) % 7]} ${d.getUTCDate()}${n > 6 ? ' de ' + ML[d.getUTCMonth()] : ''}`) + h;
}
async function voz(req: Request, t: string) {
  if (!/^[\w-]{40,80}$/.test(t)) return dice('Este enlace no vale. Copia el nuevo desde los ajustes de Arc.', 404);
  const {data: w} = await db.from('arc_private').select('id').like('id', 'voz:%').eq('v->>t', t).maybeSingle(); if (!w) return dice('Este enlace no vale. Copia el nuevo desde los ajustes de Arc.', 404);
  if (req.method !== 'POST') return dice('El enlace funciona. En el atajo, pon el método POST.', 405);
  // Vale el campo «texto» en JSON o en formulario, o el texto a secas.
  const raw = (await req.text()).slice(0, 6000); let txt = raw; try { const o = JSON.parse(raw); txt = typeof o === 'string' ? o : String(o?.texto ?? o?.Texto ?? o?.text ?? Object.values(o || {}).find(x => typeof x === 'string') ?? ''); } catch { if (/^[\w%+-]+=/.test(raw)) txt = [...new URLSearchParams(raw).values()][0] || ''; }
  txt = txt.trim().slice(0, 2000); if (!txt) return dice('No me ha llegado ningún texto. Revisa que el campo «texto» lleve el texto dictado.', 400);
  const user = String(w.id).slice(4), [hoy, ahora] = local((await meta(user, 'aviso'))?.tz || 'Europe/Madrid'), L = (apuntes(txt, hoy, ahora) as Any[]).slice(0, 20), at = Date.now();
  if (!L.length) return dice('No he entendido ninguna tarea.', 400);
  for (const [i, x] of L.entries()) await guardar(user, 'tasks', at.toString(36) + nuevo().replace(/[^a-z0-9]/g, '').slice(0, 5) + i, {...x, at: at + i});
  return dice(L.length === 1 ? `Apuntado ${cuando(L[0], hoy)}: ${L[0].text}` : `${L.length} cosas apuntadas:\n` + L.map(x => `${x.text}, ${cuando(x, hoy)}`).join('\n'));
}

// Dos ETF de iShares que cotizan en euros en Xetra y reinvierten dividendos.
const IND: Any = {sp: 'SXR8.DE', ms: 'EUNL.DE'};
async function indices(user: string) {
  const old = await meta(user, 'indices') || {}, out: Any = {...old};
  for (const k in IND) {
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${IND[k]}?range=${old[k] ? '1mo' : '2y'}&interval=1d`, {headers: {'User-Agent': 'Mozilla/5.0', Accept: 'application/json'}, signal: AbortSignal.timeout(20000)}); if (!r.ok) throw new Error('índice ' + r.status);
    const x = (await r.json()).chart?.result?.[0], c = x?.indicators?.quote?.[0]?.close, dia = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Berlin'}); if (!c?.length || x.meta?.currency !== 'EUR') throw new Error('índice raro');
    out[k] = {...old[k]}; x.timestamp.forEach((s: number, i: number) => { if (c[i] > 0) out[k][dia.format(new Date(s * 1000))] = Math.round(c[i] * 1e3) / 1e3; });
  }
  await guardar(user, 'meta', 'indices', {...out, at: Date.now()}); return {n: Object.keys(out.sp).length};
}

// Dividendos ya repartidos por cada empresa de la cartera (los fondos no reparten). El próximo cobro lo calcula la app.
async function dividendos(user: string) {
  const c = await meta(user, 'cartera'), old = await meta(user, 'divs') || {}, v: Any = {}, tks = [...new Set(((c?.pos || []) as Any[]).filter(p => !/etf|fondo|fund|índice/i.test(p.sec || '') && !/\b(etf|ucits)\b/i.test(p.n || '')).map(p => String(p.tk || '')))].filter(t => /^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(t)).slice(0, 40);
  await Promise.all(tks.map(async t => {
    try {
      const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(t)}?range=15mo&interval=1mo&events=div`, {headers: {'User-Agent': 'Mozilla/5.0', Accept: 'application/json'}, signal: AbortSignal.timeout(20000)}); if (!r.ok) throw new Error('estado ' + r.status);
      const x = (await r.json()).chart?.result?.[0]; if (!x) throw new Error('vacío'); v[t] = Object.values(x.events?.dividends || {}).filter((e: Any) => e.amount > 0).map((e: Any) => [new Date(e.date * 1000).toISOString().slice(0, 10), e.amount]).sort();
    } catch (e) { console.warn('dividendos', t, e instanceof Error ? e.message : ''); if (old.v?.[t]) v[t] = old.v[t]; }
  }));
  if (tks.length && !Object.keys(v).length) throw new Error('dividendos'); await guardar(user, 'meta', 'divs', {v, at: Date.now()}); return {n: Object.values(v).filter((l: Any) => l.length).length};
}

Deno.serve(async req => {
  const v = new URL(req.url).searchParams.get('v');
  try {
    if (v != null) return await voz(req, v);
    if (req.method === 'OPTIONS') return new Response(null, {headers: cors});
    if (req.method !== 'POST') return json({error: 'método'}, 405);
    const {data: {user}} = await db.auth.getUser((req.headers.get('authorization') || '').replace(/^Bearer /, '')); if (!user) return json({error: 'sesión'}, 401);
    const q = await req.json().catch(() => ({})) as Any;
    if (q.a === 'voz') { const id = 'voz:' + user.id, old = (await db.from('arc_private').select('v').eq('id', id).maybeSingle()).data?.v as Any; if (old?.t && !q.nuevo) return json({t: old.t}); const t = nuevo(), {error} = await db.from('arc_private').upsert({id, v: {t}}); if (error) throw error; return json({t}); }
    if (q.a === 'indices') return json(await indices(user.id));
    if (q.a === 'dividendos') return json(await dividendos(user.id));
    return json({error: 'acción'}, 400);
  } catch (e) { console.error(e instanceof Error ? e.message : 'error'); return v != null ? dice('No se ha podido apuntar. Prueba otra vez.', 500) : json({error: 'servidor'}, 500); }
});
