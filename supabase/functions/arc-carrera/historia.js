// Arc: el pasado que la función `arc` no trae. Ella guarda desde 90 días antes de conectar Garmin; esto completa hasta 400 días
// y añade el VO2 máx y el peso. Lee igual que arc/conectores.js, pero compacta cada día en una lista para que la app cargue rápido.
export const add = (s, n) => new Date(Date.parse(s + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const r = (n, d = 1) => n == null || !isFinite(n) ? null : Math.round(n * 10 ** d) / 10 ** d;
const lista = j => Array.isArray(j) ? j : j?.data || [];
const hora = x => { if (x == null) return null; const d = new Date(typeof x === 'number' ? x : /[zZ]$|[+-]\d\d:?\d\d$/.test(x) ? x : x + 'Z'); return isNaN(d) ? null : d.toISOString().slice(11, 16); };

/** VO2 máx de cada día que Garmin lo recalculó. Admite la respuesta por deportes y la plana. */
export function leerVo(j) {
  const o = {};
  for (const x of lista(j)) for (const y of [x?.generic, x?.running, x]) { const d = y?.calendarDate, v = y?.vo2MaxPreciseValue ?? y?.vo2MaxValue ?? y?.vO2MaxValue; if (d && v > 10 && !/cycl/i.test(y.sport || '')) { o[d] = r(v); break; } }
  return o;
}
/** Peso de cada día en kg. */
export function leerPeso(j) {
  const o = {};
  for (const x of j?.dailyWeightSummaries || lista(j)) { const w = x?.latestWeight?.weight ?? x?.weight, d = x?.summaryDate || x?.calendarDate; if (d && w > 2e4) o[d] = r(w / 1000); }
  return o;
}
/** Un día: [sueño h, nota, profundo h, REM h, se acuesta, se levanta, VFC, pulso en reposo, estrés, batería, pasos, min moderados, min vigorosos, kcal]. Lo nuevo, siempre al final. */
export function leerDia({sum, sleep, hrv}) {
  const o = {}, at = d => o[d] = o[d] || Array(14).fill(null), put = (d, i, l) => l.forEach((v, k) => { if (v != null) at(d)[i + k] = v; });
  for (const s of lista(sleep)) if (s.calendarDate && s.sleepTimeSeconds > 0) put(s.calendarDate, 0, [r(s.sleepTimeSeconds / 3600, 2), s.sleepScores?.overall?.value, r(s.deepSleepSeconds / 3600, 2), r(s.remSleepSeconds / 3600, 2), hora(s.sleepStartTimestampLocal), hora(s.sleepEndTimestampLocal)]);
  for (const s of hrv?.hrvSummaries || []) if (s.calendarDate) put(s.calendarDate, 6, [r(s.lastNightAvg, 0)]);
  for (const s of lista(sum)) if (s.calendarDate) put(s.calendarDate, 7, [s.heartRate?.restingValue, s.stress?.avgLevel, s.bodyBattery?.maxValue, s.movement?.steps?.value, s.intensityMinutes?.moderate, s.intensityMinutes?.vigorous, s.calories?.burnedActive]);
  // Los días sin reloj llegan casi vacíos: sin sueño, sin pulso y sin pasos no dicen nada.
  return Object.fromEntries(Object.entries(o).filter(([, l]) => l[0] || l[7] || l[10] > 200));
}
/** Días de `desde` a `hasta` en ventanas de 30, tres a la vez para no apretar a Garmin. */
export async function leerDias(get, desde, hasta) {
  const V = [], o = {}; for (let b = hasta; b >= desde; b = add(b, -30)) V.push([add(b, -29) < desde ? desde : add(b, -29), b]);
  while (V.length) for (const x of await Promise.all(V.splice(0, 3).map(async ([a, b]) => { const [sum, sleep, hrv] = await Promise.all([get(`/usersummary-service/v2/dailysummaries?startDate=${a}&endDate=${b}`), get(`/sleep-service/sleep/dailySleepSummariesByDate?startDate=${a}&endDate=${b}`), get(`/hrv-service/hrv/daily/${a}/${b}`)]); return leerDia({sum, sleep, hrv}); }))) Object.assign(o, x);
  return Object.fromEntries(Object.entries(o).sort());
}

const TIPO = [[/hiit/, 'HighIntensityIntervalTraining'], [/strength/, 'WeightTraining'], [/run/, 'Run'], [/cycl|bik|ride/, 'Ride'], [/swim/, 'Swim'], [/padel|paddelball/, 'Padel'], [/walk/, 'Walk'], [/hik/, 'Hike'], [/climb|boulder/, 'RockClimbing'], [/basket/, 'Basketball'], [/row/, 'Rowing'], [/yoga/, 'Yoga']];
const limpio = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ''));
export const leerAct = a => {
  const k = String(a.activityType?.typeKey || '').toLowerCase(), z = [1, 2, 3, 4, 5].map(i => Math.round((a['hrTimeInZone_' + i] || 0) / 60)), ej = (a.summarizedExerciseSets || []).filter(x => x.category && x.category !== 'UNKNOWN').slice(0, 12).map(x => limpio({c: String(x.subCategory || x.category).toLowerCase().replace(/_/g, ' '), s: x.sets, r: x.reps, w: x.maxWeight > 0 ? r(x.maxWeight / 1000) : null}));
  return {id: 'g' + a.activityId, t: String(a.startTimeLocal).replace(' ', 'T').slice(0, 19), k: TIPO.find(([re]) => re.test(k))?.[1] || (k ? k[0].toUpperCase() + k.slice(1).replace(/_/g, ' ') : 'Workout'), n: String(a.activityName || 'Entreno').slice(0, 90), d: r((a.distance || 0) / 1000, 2), s: Math.round(a.movingDuration || a.duration || 0), l: r(a.activityTrainingLoad, 0) || 0,
    ...limpio({hr: r(a.averageHR, 0) || null, hm: r(a.maxHR, 0) || null, kc: r(a.calories, 0) || null, up: r(a.elevationGain, 0) || null, te: r(a.aerobicTrainingEffect) || null, an: r(a.anaerobicTrainingEffect) || null, vo: r(a.vO2MaxValue, 0) || null, cad: r(a.averageRunningCadenceInStepsPerMinute, 0) || null, w: r(a.avgPower, 0) || null, z: z.some(Boolean) ? z : null, ej: ej.length ? ej : null})};
};
/** Entrenos anteriores a los que ya tiene la app, de cien en cien. */
export async function leerActs(get, desde, hasta) {
  const l = []; for (let i = 0; i < 500; i += 100) { const q = await get(`/activitylist-service/activities/search/activities?start=${i}&limit=100&startDate=${desde}&endDate=${hasta}`); if (!Array.isArray(q)) break; l.push(...q.filter(a => a.activityId && a.startTimeLocal).map(leerAct)); if (q.length < 100) break; } return l;
}
