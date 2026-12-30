// Arc: conectores de entreno, salud y cine. Piezas puras: direcciones que se piden y cómo se convierte cada respuesta.
import { add } from './lib.js';
const r1 = (n, d = 1) => n == null || !isFinite(n) ? null : Math.round(n * 10 ** d) / 10 ** d;
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ''));
const pad = n => String(n).padStart(2, '0');
// Garmin da las horas locales como si fueran UTC, en milisegundos o en texto.
const clock = x => { if (x == null) return null; const d = new Date(typeof x === 'number' ? x : /[zZ]$|[+-]\d\d:?\d\d$/.test(x) ? x : x + 'Z'); return isNaN(d) ? null : pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); };
const kind = k => { k = String(k || '').toLowerCase(); for (const [re, v] of [[/hiit/, 'HighIntensityIntervalTraining'], [/strength/, 'WeightTraining'], [/run/, 'Run'], [/cycl|bik|ride/, 'Ride'], [/swim/, 'Swim'], [/padel|paddelball/, 'Padel'], [/walk/, 'Walk'], [/hik/, 'Hike'], [/climb|boulder/, 'RockClimbing'], [/basket/, 'Basketball'], [/row/, 'Rowing'], [/yoga/, 'Yoga']]) if (re.test(k)) return v; return k ? k[0].toUpperCase() + k.slice(1).replace(/_/g, ' ') : 'Workout'; };

export const KEYS = {hoja: k => { const m = String(k).match(/\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,80})(?:[\/?#]|$)/); return m && m[1] !== 'e' && m[1]; }, garmin: k => /^\S{20,3000}$/.test(k) && k, intervals: k => /^[\w-]{10,100}$/.test(k) && k, letterboxd: k => { const m = String(k).match(/^(?:https?:\/\/)?(?:www\.)?letterboxd\.com\/([\w-]{1,40})\/?/i) || String(k).match(/^@?([\w-]{1,40})$/); return m && m[1].toLowerCase(); }};

/* ---------- Garmin Connect Personal API ---------- */
export const GARMIN = 'https://personal.connectapi.garmin.com';
export const jwt = t => { const m = String(t).match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/); if (!m) return null; let exp = 0; try { exp = JSON.parse(atob(m[0].split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp || 0; } catch { /* sin fecha */ } return {tok: m[0], exp: exp * 1000}; };
export const garminUrls = (a, b) => ({sum: `/usersummary-service/v2/dailysummaries?startDate=${a}&endDate=${b}`, sleep: `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${a}&endDate=${b}`, hrv: `/hrv-service/hrv/daily/${a}/${b}`});
export const garminActs = (a, b, start) => `/activitylist-service/activities/search/activities?start=${start}&limit=100&startDate=${a}&endDate=${b}`;
export function readGarmin({sum, sleep, hrv}) {
  const o = {}, at = d => o[d] = o[d] || {};
  for (const s of sum?.data || (Array.isArray(sum) ? sum : [])) if (s.calendarDate) Object.assign(at(s.calendarDate), clean({fc: s.heartRate?.restingValue, bb: s.bodyBattery?.maxValue, es: s.stress?.avgLevel, pasos: s.movement?.steps?.value, meta: s.movement?.steps?.goal, km: r1((s.movement?.steps?.distanceInMeters ?? NaN) / 1000, 1), pisos: s.movement?.floorsAscended?.value, kcal: s.calories?.burnedActive, mod: s.intensityMinutes?.moderate, vig: s.intensityMinutes?.vigorous, mi: s.intensityMinutes?.goal}));
  for (const s of Array.isArray(sleep) ? sleep : sleep?.data || []) if (s.calendarDate && s.sleepTimeSeconds > 0) Object.assign(at(s.calendarDate), clean({h: r1(s.sleepTimeSeconds / 3600, 2), n: s.sleepScores?.overall?.value, prof: r1(s.deepSleepSeconds / 3600, 2), rem: r1(s.remSleepSeconds / 3600, 2), bed: clock(s.sleepStartTimestampLocal), up: clock(s.sleepEndTimestampLocal)}));
  for (const s of hrv?.hrvSummaries || []) if (s.calendarDate) Object.assign(at(s.calendarDate), clean({vfc: r1(s.lastNightAvg, 0), vfcS: r1(s.weeklyAvg, 0)}));
  return Object.fromEntries(Object.entries(o).filter(([, v]) => Object.keys(v).length));
}
// En pádel, Garmin apenas ve movimiento (3 min de 96): vale la duración total.
export const readGarminActs = l => (Array.isArray(l) ? l : []).filter(a => a.activityId && a.startTimeLocal).map(a => {
  const z = [1, 2, 3, 4, 5].map(i => Math.round((a['hrTimeInZone_' + i] || 0) / 60)), ej = (a.summarizedExerciseSets || []).filter(x => x.category && x.category !== 'UNKNOWN').slice(0, 12).map(x => clean({c: String(x.subCategory || x.category).toLowerCase().replace(/_/g, ' '), s: x.sets, r: x.reps, w: x.maxWeight > 0 ? r1(x.maxWeight / 1000, 1) : null}));
  return {id: 'g' + a.activityId, t: String(a.startTimeLocal).replace(' ', 'T').slice(0, 19), k: kind(a.activityType?.typeKey), n: String(a.activityName || 'Entreno').slice(0, 90), d: r1((a.distance || 0) / 1000, 2), s: Math.round((kind(a.activityType?.typeKey) === 'Padel' ? a.duration : 0) || a.movingDuration || a.duration || 0), l: r1(a.activityTrainingLoad, 0) || 0,
    ...clean({hr: r1(a.averageHR, 0) || null, hm: r1(a.maxHR, 0) || null, kc: r1(a.calories, 0) || null, up: r1(a.elevationGain, 0) || null, te: r1(a.aerobicTrainingEffect) || null, an: r1(a.anaerobicTrainingEffect) || null, vo: r1(a.vO2MaxValue, 0) || null, cad: r1(a.averageRunningCadenceInStepsPerMinute, 0) || null, w: r1(a.avgPower, 0) || null, bb: a.differenceBodyBattery || null, z: z.some(Boolean) ? z : null, ej: ej.length ? ej : null})};
});

/* ---------- Intervals.icu (Zepp) ---------- */
export const INTERVALS = 'https://intervals.icu/api/v1/athlete/0';
export function readIntervals(w) { const o = {}; for (const x of Array.isArray(w) ? w : []) { const v = clean({h: x.sleepSecs > 0 ? r1(x.sleepSecs / 3600, 2) : null, n: r1(x.sleepScore, 0), vfc: r1(x.hrv, 0), fc: r1(x.restingHR, 0), pasos: x.steps, ready: r1(x.readiness, 0), kg: r1(x.weight, 1)}); if (/^\d{4}-\d\d-\d\d$/.test(x.id) && Object.keys(v).length) o[x.id] = v; } return o; }
// Lo que Intervals recibe de Strava no se puede leer por su API: llega sin datos y se descarta.
export const readIntervalsActs = l => (Array.isArray(l) ? l : []).filter(a => a.id && a.start_date_local && a.type && a.source !== 'STRAVA').map(a => ({id: 'i' + a.id, t: String(a.start_date_local).slice(0, 19), k: a.type, n: String(a.name || 'Entreno').slice(0, 90), d: r1((a.distance || 0) / 1000, 2), s: Math.round(a.moving_time || a.elapsed_time || 0), l: r1(a.icu_training_load, 0) || 0}));

/* ---------- Letterboxd ---------- */
const ent = s => String(s).replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#x([\da-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
export function readLetterboxd(xml) {
  const out = [];
  for (const [, it] of String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const g = t => { const m = it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? ent(m[1]) : null; }, t = g('letterboxd:filmTitle'), d = g('letterboxd:watchedDate'); if (!t || !/^\d{4}-\d\d-\d\d$/.test(d || '')) continue;
    const r = parseFloat(g('letterboxd:memberRating')), img = (g('description') || '').match(/src="(https:\/\/a\.ltrbxd\.com\/[^"]+)"/), u = g('link');
    out.push(clean({id: (g('guid') || t + d).replace(/[^\w-]/g, '').slice(-40), t: t.slice(0, 140), y: +g('letterboxd:filmYear') || null, d, r: isFinite(r) ? r * 2 : null, rw: g('letterboxd:rewatch') === 'Yes' || null, p: img?.[1], u: /^https:\/\/letterboxd\.com\//.test(u || '') ? u : null, m: +g('tmdb:movieId') || null}));
  }
  return out;
}
// Letterboxd no da el director: se busca en Wikidata por el código de TMDB de cada película.
export const dirQuery = ids => `SELECT ?id ?dLabel WHERE { VALUES ?id { ${ids.map(i => `"${+i}"`).join(' ')} } ?f wdt:P4947 ?id; wdt:P57 ?d. SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en,mul,ca,fr,de,it". } }`;
export function readDirs(j) { const o = {}; for (const b of j?.results?.bindings || []) { const n = b.dLabel?.value, i = b.id?.value; if (i && n && !/^Q\d+$/.test(n)) { o[i] = o[i] || []; if (!o[i].includes(n) && o[i].length < 3) o[i].push(n.slice(0, 60)); } } return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.join(' y ').replace(/ y (?=.* y )/g, ', ')])); }
// Se conserva lo ya guardado: los servicios solo devuelven lo más reciente.
export const keepDays = (a, b, today) => Object.fromEntries(Object.entries({...a, ...b}).filter(([d]) => d >= add(today, -400)).sort());
export const keepList = (a, b, n, k) => [...b, ...(a || []).filter(x => !b.some(y => y.id === x.id))].sort((x, y) => String(y[k]).localeCompare(String(x[k]))).slice(0, n);

/* ---------- Hoja de inversiones (Google Sheets compartida con enlace de lector) ---------- */
export const sheetTabs = html => Object.fromEntries([...String(html).matchAll(/items\.push\(\{name: "((?:[^"\\]|\\.)*)"[\s\S]{0,600}?gid: "(\d+)"/g)].map(m => [m[1].replace(/\\x([\da-f]{2})|\\u([\da-f]{4})/gi, (_, a, b) => String.fromCharCode(parseInt(a || b, 16))).replace(/\\(.)/g, '$1'), m[2]]));
export function csv(s) { const o = []; let r = [], c = '', q = false; s = String(s); for (let i = 0; i < s.length; i++) { const x = s[i]; if (q) { if (x === '"') { if (s[i + 1] === '"') { c += x; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === ',') { r.push(c); c = ''; } else if (x === '\n' || x === '\r') { if (x === '\r' && s[i + 1] === '\n') i++; r.push(c); o.push(r); r = []; c = ''; } else c += x; } if (c || r.length) { r.push(c); o.push(r); } return o; }
const eur = x => { x = String(x ?? ''); const n = parseFloat(x.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.').replace(/-/g, '')); return isNaN(n) ? null : /\(|-|−/.test(x) ? -n : n; };
/** Cuánto han subido o bajado las posiciones entre dos lecturas de la hoja (1 = igual). Usa el precio por acción en euros, así que comprar, vender o ingresar no cuenta como ganar. */
export function rend(a, b) {
  if (!a?.pos?.length || !b?.pos?.length) return 1; let x = 0, y = 0;
  for (const p of a.pos) { const q = b.pos.find(z => z.tk === p.tk); if (!q || !(p.sh > 0) || !(q.sh > 0) || !(p.val > 0) || !(q.val > 0)) continue; const r = q.val / q.sh / (p.val / p.sh); if (r < .6 || r > 1.6) continue; x += p.val; y += p.val * r; }
  const dv = (b.divT || 0) - (a.divT || 0); return x ? (y + (dv > 0 && dv < x * .05 ? dv : 0)) / x : 1;
}
export function readCartera(v, dv, rs) {
  const h = v.findIndex(r => r[0] === 'Activo' && r[1] === 'Ticker'); if (h < 0) return null;
  const C = {n: 'Activo', tk: 'Ticker', sec: 'Sector', cur: 'Divisa', sh: 'Acciones', avg: 'Precio medio (divisa)', px: 'Precio actual (divisa)', val: 'Valor actual (€)', cost: 'Coste (€)', res: 'Resultado (€)'}, pos = [];
  for (const r of v.slice(h + 1)) { if (!r[1]) break; const o = {}; for (const k in C) { const x = r[v[h].indexOf(C[k])]; o[k] = ['n', 'tk', 'sec', 'cur'].includes(k) ? x || '' : eur(x); } if (o.val != null) pos.push(o); }
  const lab = t => { for (const r of v.slice(0, h)) { const i = r.indexOf(t); if (i >= 0) return eur(r[i + 1]); } return null; }, dr = (dv || []).find(r => r[0] === 'Total mensual') || [];
  let sales = null; (rs || []).forEach((r, i) => { const j = r.indexOf('Resultado ventas 2026'); if (j >= 0) sales = eur(rs[i + 1]?.[j]); });
  return pos.length ? {pos: pos.sort((a, b) => b.val - a.val), cash: lab('Efectivo disponible') || 0, V: lab('Posiciones confirmadas'), K: lab('Coste confirmado'), div: dr.slice(2, 14).map(x => eur(x) || 0), divT: eur(dr[14]), sales} : null;
}
