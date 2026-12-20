// Arc: conectores de entreno, salud y cine. Piezas puras: direcciones que se piden y cómo se convierte cada respuesta.
import { add } from './lib.js';
const r1 = (n, d = 1) => n == null || !isFinite(n) ? null : Math.round(n * 10 ** d) / 10 ** d;
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ''));
const pad = n => String(n).padStart(2, '0');
// Garmin da las horas locales como si fueran UTC, en milisegundos o en texto.
const clock = x => { if (x == null) return null; const d = new Date(typeof x === 'number' ? x : /[zZ]$|[+-]\d\d:?\d\d$/.test(x) ? x : x + 'Z'); return isNaN(d) ? null : pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); };
const kind = k => { k = String(k || '').toLowerCase(); for (const [re, v] of [[/hiit/, 'HighIntensityIntervalTraining'], [/strength/, 'WeightTraining'], [/run/, 'Run'], [/cycl|bik|ride/, 'Ride'], [/swim/, 'Swim'], [/padel|paddelball/, 'Padel'], [/walk/, 'Walk'], [/hik/, 'Hike'], [/climb|boulder/, 'RockClimbing'], [/basket/, 'Basketball'], [/row/, 'Rowing'], [/yoga/, 'Yoga']]) if (re.test(k)) return v; return k ? k[0].toUpperCase() + k.slice(1).replace(/_/g, ' ') : 'Workout'; };

export const KEYS = {garmin: k => /^\S{20,3000}$/.test(k) && k, intervals: k => /^[\w-]{10,100}$/.test(k) && k, letterboxd: k => { const m = String(k).match(/^(?:https?:\/\/)?(?:www\.)?letterboxd\.com\/([\w-]{1,40})\/?/i) || String(k).match(/^@?([\w-]{1,40})$/); return m && m[1].toLowerCase(); }};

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
export const readGarminActs = l => (Array.isArray(l) ? l : []).filter(a => a.activityId && a.startTimeLocal).map(a => {
  const z = [1, 2, 3, 4, 5].map(i => Math.round((a['hrTimeInZone_' + i] || 0) / 60)), ej = (a.summarizedExerciseSets || []).filter(x => x.category && x.category !== 'UNKNOWN').slice(0, 12).map(x => clean({c: String(x.subCategory || x.category).toLowerCase().replace(/_/g, ' '), s: x.sets, r: x.reps, w: x.maxWeight > 0 ? r1(x.maxWeight / 1000, 1) : null}));
  return {id: 'g' + a.activityId, t: String(a.startTimeLocal).replace(' ', 'T').slice(0, 19), k: kind(a.activityType?.typeKey), n: String(a.activityName || 'Entreno').slice(0, 90), d: r1((a.distance || 0) / 1000, 2), s: Math.round(a.movingDuration || a.duration || 0), l: r1(a.activityTrainingLoad, 0) || 0,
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
    out.push(clean({id: (g('guid') || t + d).replace(/[^\w-]/g, '').slice(-40), t: t.slice(0, 140), y: +g('letterboxd:filmYear') || null, d, r: isFinite(r) ? r * 2 : null, rw: g('letterboxd:rewatch') === 'Yes' || null, p: img?.[1], u: /^https:\/\/letterboxd\.com\//.test(u || '') ? u : null}));
  }
  return out;
}
// Se conserva lo ya guardado: los servicios solo devuelven lo más reciente.
export const keepDays = (a, b, today) => Object.fromEntries(Object.entries({...a, ...b}).filter(([d]) => d >= add(today, -400)).sort());
export const keepList = (a, b, n, k) => [...b, ...(a || []).filter(x => !b.some(y => y.id === x.id))].sort((x, y) => String(y[k]).localeCompare(String(x[k]))).slice(0, n);
