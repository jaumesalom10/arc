// Arc: análisis de cada carrera, aparte de la función `arc` para no tocar avisos, calendario ni widgets.
// Baja de Garmin el archivo original de las carreras nuevas, lo resume (fit.js) y lo guarda en a3:meta/ritmo.
// También completa el pasado hasta 400 días, con VO2 máx y peso (historia.js), en a3:meta/historia.
// Con {ruta: 'g123'} da el recorrido de una carrera y las calles de debajo, y lo guarda en arc_private, donde solo entra el servidor.
// Comprueba ella misma quién llama: la app, con la sesión de la persona, o el reloj de la base de datos, con su secreto.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { leerFit, resumir, unzip } from './fit.js';
import { calles, trazado } from './ruta.js';
import { add, leerActs, leerDias, leerPeso, leerVo } from './historia.js';

const SITE = 'https://jaumesalom10.github.io', GARMIN = 'https://personal.connectapi.garmin.com';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: {persistSession: false}});
const cors = {'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin'};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), {status, headers: {...cors, 'Content-Type': 'application/json'}});
// deno-lint-ignore no-explicit-any
type Any = any;

const priv = async (id: string) => (await db.from('arc_private').select('v').eq('id', id).maybeSingle()).data?.v as Any;
const meta = async (user: string, id: string) => (await db.from('arc_items').select('body').eq('user_id', user).eq('kind', 'a3:meta').eq('id', id).maybeSingle()).data?.body as Any;
const ask = (url: string, headers: Record<string, string>, post = false) => fetch(url, {method: post ? 'POST' : 'GET', headers, redirect: 'error', signal: AbortSignal.timeout(25000)});

// Mismo pase que usa la función `arc`: dura unas horas y se renueva con la clave guardada.
async function pase(user: string, v: Any) {
  if (v.tok && v.exp > Date.now() + 6e5) return v.tok as string;
  const r = await ask(GARMIN + '/personalapitoken-service/personal-api/personal-api-key/token', {Authorization: 'ApiKey ' + v.key, Accept: '*/*'}, true); if (!r.ok) throw new Error('pase ' + r.status);
  const tok = (await r.text()).match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/)?.[0]; if (!tok) throw new Error('pase');
  let exp = 0; try { exp = JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 || 0; } catch { /* sin fecha */ }
  await db.from('arc_private').upsert({id: 'con:garmin:' + user, v: {...v, tok, exp: exp || Date.now() + 72e6}}); return tok;
}

const guardar = (user: string, id: string, body: Any) => db.from('arc_items').upsert({user_id: user, kind: 'a3:meta', id, body, updated_at: new Date().toISOString()});

// El pasado se baja una vez; el VO2 máx y el peso, una vez al día.
async function historia(user: string, v: Any, G: Any) {
  const old = await meta(user, 'historia') || {}; if (!G?.days || old.at && Date.now() - old.at < 72e6) return old;
  const hoy = new Date().toISOString().slice(0, 10), ini = add(hoy, -400), d0 = Object.keys(G.days).sort()[0], h = {Authorization: 'Bearer ' + await pase(user, v), Accept: 'application/json'}; let fallos = 0;
  const get = async (p: string) => { try { const r = await ask(GARMIN + p, h); if (!r.ok) { await r.body?.cancel(); throw new Error('estado ' + r.status); } return JSON.parse(await r.text() || 'null'); } catch (e) { fallos++; console.warn('historia', p.split('?')[0].slice(0, 50), e instanceof Error ? e.message : ''); return null; } };
  const vo = await get(`/metrics-service/metrics/maxmet/daily/${add(hoy, -365)}/${hoy}`), kg = await get(`/weight-service/weight/range/${add(hoy, -365)}/${hoy}`); let {d, acts, lleno} = old; const antes = fallos;
  if (!lleno) { const t0 = G.acts?.at(-1)?.t?.slice(0, 10) || d0; d = await leerDias(get, ini, add(d0, -1)); acts = t0 > ini ? (await leerActs(get, ini, t0)).filter(a => !G.acts.some((b: Any) => b.id === a.id)) : []; lleno = fallos === antes; }
  const n = {d: d || {}, acts: acts || [], vo: {...old.vo, ...leerVo(vo)}, kg: {...old.kg, ...leerPeso(kg)}, lleno: !!lleno, at: Date.now()}; await guardar(user, 'historia', n); return n;
}

async function leer(user: string) {
  const v = await priv('con:garmin:' + user); if (!v?.key) return {error: 'sin garmin'};
  const G = await meta(user, 'garmin'), H = await historia(user, v, G).catch(e => { console.warn('historia', e?.message); return {} as Any; }), hist = {dias: Object.keys(H.d || {}).length, entrenos: H.acts?.length || 0, vo2: Object.keys(H.vo || {}).length, peso: Object.keys(H.kg || {}).length, lleno: !!H.lleno};
  const old = await meta(user, 'ritmo') || {}, runs = [...(G?.acts || []), ...(H.acts || [])].filter((a: Any) => /Run/.test(a.k) && a.d >= 1 && /^g\d+$/.test(a.id)).slice(0, 120) as Any[];
  // Tres intentos por carrera: un archivo que no se deja leer no se pide para siempre.
  const r: Any = Object.fromEntries(Object.entries(old.r || {}).filter(([id]) => runs.some(a => a.id === id))), x: Any = {...old.x}, todo = runs.filter(a => !r[a.id] && (x[a.id] || 0) < 3).slice(0, 8), zonas = !old.zAt || Date.now() - old.zAt > 6048e5;
  if (!todo.length && !zonas) return {nuevas: 0, total: Object.keys(r).length, hist};
  const h = {Authorization: 'Bearer ' + await pase(user, v), Accept: '*/*'}; let nuevas = 0, z = old.z, zAt = old.zAt;
  if (zonas) try { const q = await ask(GARMIN + '/biometric-service/heartRateZones/v2?generateDefaults=true', h); if (!q.ok) throw new Error('zonas ' + q.status); const l = await q.json() as Any[], s = l.find(k => k.sport === 'RUNNING') || l.find(k => k.sport === 'DEFAULT') || l[0], f = [1, 2, 3, 4, 5].map(i => s?.[`zone${i}Floor`]); if (f.every(n => n > 0)) z = {f, m: s.maxHeartRateUsed || null}; zAt = Date.now(); } catch (e) { console.warn(e instanceof Error ? e.message : ''); }
  for (const a of todo) try {
    const q = await ask(GARMIN + '/download-service/files/activity/' + a.id.slice(1), h); if (!q.ok) { await q.body?.cancel(); throw new Error('archivo ' + q.status); }
    const b = new Uint8Array(await q.arrayBuffer()); if (b.length > 1e7) throw new Error('grande');
    const s = resumir(leerFit(b[0] === 0x50 && b[1] === 0x4b ? await unzip(b) : b)); if (!s) throw new Error('sin datos'); r[a.id] = s; nuevas++;
  } catch (e) { x[a.id] = (x[a.id] || 0) + 1; console.warn('carrera', e instanceof Error ? e.message : ''); }
  // La curva solo se guarda en las 15 últimas; los parciales, en todas.
  runs.slice(15).forEach(a => { if (r[a.id]) delete r[a.id].g; });
  await guardar(user, 'ritmo', {r, x, z: z || null, zAt: zAt || null, at: Date.now()});
  return {nuevas, total: Object.keys(r).length, quedan: todo.length - nuevas, zonas: !!z, hist};
}

// Recorrido en metros desde su centro, sin coordenadas. Las calles las pide el servidor, así que el servicio de mapas no ve a la persona.
async function ruta(user: string, id: string) {
  const k = `ruta:${user}:${id}`, old = await priv(k); if (old?.m || old && Date.now() - old.at < 36e5) return old;
  const [G, H] = [await meta(user, 'garmin'), await meta(user, 'historia')], a = [...(G?.acts || []), ...(H?.acts || [])].find((x: Any) => x.id === id && /Run|Walk|Hike|Ride/.test(x.k)); if (!a) return {error: 'carrera'};
  const v = await priv('con:garmin:' + user); if (!v?.key) return {error: 'sin garmin'};
  const q = await ask(GARMIN + '/download-service/files/activity/' + id.slice(1), {Authorization: 'Bearer ' + await pase(user, v), Accept: '*/*'}); if (!q.ok) { await q.body?.cancel(); throw new Error('archivo ' + q.status); }
  const b = new Uint8Array(await q.arrayBuffer()); if (b.length > 1e7) throw new Error('grande');
  const t = trazado(leerFit(b[0] === 0x50 && b[1] === 0x4b ? await unzip(b) : b, true)), n: Any = {p: t?.p || null, m: null, at: Date.now()};
  // Sin mapa se enseña igual el recorrido, y se vuelve a intentar pasada una hora.
  if (t) try { n.m = await calles(t); } catch (e) { console.warn('calles', e instanceof Error ? e.message : ''); }
  else n.m = {};
  await db.from('arc_private').upsert({id: k, v: n}); return n;
}

Deno.serve(async req => {
  try {
    if (req.method === 'OPTIONS') return new Response(null, {headers: cors});
    if (req.method !== 'POST') return json({error: 'método'}, 405);
    const cron = req.headers.get('x-arc-cron'), id = String((await req.json().catch(() => null))?.ruta || ''), pide = /^g\d+$/.test(id);
    if (cron) {
      const s = (await priv('cron'))?.s; if (!s || s.length !== cron.length || s !== cron) return json({error: 'no'}, 401);
      const {data} = await db.from('arc_private').select('id').like('id', 'con:garmin:%'), out = [];
      // Para el reloj, solo cuántos puntos hay: el recorrido no sale de aquí.
      if (pide) { for (const w of data || []) { const x = await ruta(String(w.id).slice(11), id); out.push({puntos: x.p?.length || 0, calles: x.m?.c?.map((l: Any) => l.length) || null, error: x.error}); } return json(out); }
      for (const w of data || []) out.push(await leer(String(w.id).slice(11)).catch(e => ({error: e?.message}))); return json(out);
    }
    const {data: {user}} = await db.auth.getUser((req.headers.get('authorization') || '').replace(/^Bearer /, '')); if (!user) return json({error: 'sesión'}, 401);
    return json(await (pide ? ruta(user.id, id) : leer(user.id)));
  } catch (e) { console.error(e instanceof Error ? e.message : 'error'); return json({error: 'servidor'}, 500); }
});
