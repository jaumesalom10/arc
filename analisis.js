'use strict';
/* ---------- Análisis: qué se relaciona con qué en tus datos, y qué hacer con ello ----------
   Sueño, VFC y pulso en reposo salen del Amazfit y el resto del Garmin. Lo anterior al Amazfit es del Garmin, corregido (noc en core.js). Las relaciones están escogidas de antemano, no buscadas:
   se quita la tendencia de cada mes, se corrige por días seguidos parecidos y por probar varias a la vez, y se dice cuándo no hay nada. */
const prom = l => l.length ? l.reduce((a, x) => a + x, 0) / l.length : null;
const cuantil = (l, q) => { const s = [...l].sort((a, b) => a - b), i = (s.length - 1) * q, k = Math.floor(i); return s.length ? s[k] + (s[Math.min(k + 1, s.length - 1)] - s[k]) * (i - k) : null; };
const hhmm = m => { m = Math.round(m); return `${Math.floor(m / 60) % 24}:${pad((m % 60 + 60) % 60)}`; };
const minTxt = v => { v = Math.abs(v); return v >= 90 ? hm(v / 60) : `${num(v, 0)}\u00a0min`; };
// La noche empieza por la tarde: pasada la medianoche se sigue contando (1:30 = 25,5 h).
const noche = t => { const m = mins(t); return m < 900 ? m + 1440 : m; };
const carga = a => a.l || Math.round((a.e || 0) / .45);

/* ---- Los datos, día a día, en listas del mismo largo ---- */
let BS = {};
function base() {
  const A = acts(), g = S.meta.garmin, p = S.meta.historia, z = S.meta.intervals, r = S.meta.ritmo, t = today(); if (BS.A === A && BS.z === z && BS.g === g && BS.p === p && BS.r === r && BS.t === t && BS.y === S.days && BS.k === S.tasks && BS.ra === S.ra) return BS;
  const d0 = [Object.keys(p?.d || {}).sort()[0], Object.keys(g?.days || {}).sort()[0], A.at(-1)?.t.slice(0, 10)].filter(Boolean).sort()[0] || t, xs = []; for (let d = d0; d <= t && xs.length < 800; d = add(d, 1)) xs.push(d);
  const M = xs.map(move), C = {}, K = {}, last = xs.length - 1, dia = f => M.map((m, i) => i === last ? null : m[f] ?? null); A.forEach(a => { const d = a.t.slice(0, 10); C[d] = (C[d] || 0) + carga(a); if (cuenta(a)) K[d] = (K[d] || 0) + 1; });
  const ef = {}; aPulso().forEach(x => { ef[x.t] = x.v; });
  const v = {h: xs.map(d => noc('h', d)), bed: M.map(m => m.bed ? noche(m.bed) : null), up: M.map(m => m.up ? mins(m.up) : null), prof: M.map(m => m.prof ?? null), rem: M.map(m => m.rem ?? null), n: xs.map(d => noc('n', d)), vfc: xs.map(d => noc('vfc', d)), fc: xs.map(d => noc('fc', d)), es: dia('es'), pasos: dia('pasos'), kcal: dia('kcal'), load: xs.map((d, i) => i === last ? null : C[d] || 0), tr: xs.map((d, i) => i === last ? null : K[d] ? 1 : 0), ef: xs.map(d => ef[d] ?? null), hoo: xs.map(d => hooper(d)), ...propias(xs)};
  return BS = {A, g, p, z, r, t, y: S.days, k: S.tasks, ra: S.ra, xs, v, C, K, dt: {}, ix: Object.fromEntries(xs.map((d, i) => [d, i])), nn: v.h.filter(x => x != null).length};
}
// Lo que apuntas en Arc y en Reading Arc, desde el primer día que lo usaste. Hoy no cuenta: está a medias.
function propias(xs) { const H = hechas(), n = xs.length - 1, s = f => { const i0 = xs.findIndex(d => f(d) > 0); return xs.map((d, i) => i0 < 0 || i < i0 || i === n ? null : f(d) || 0); }; return {tar: s(d => H[d]), pag: s(pagesOn), foc: s(d => day(d).focus)}; }
// Media de los últimos n días con dato, si hay al menos un tercio.
const movil = (v, n) => v.map((_, i) => { const l = v.slice(Math.max(0, i - n + 1), i + 1).filter(x => x != null); return l.length >= n / 3 && i >= n / 3 ? prom(l) : null; });

/* ---- Estadística ---- */
const rangos = l => { const s = l.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = Array(l.length); for (let i = 0; i < s.length;) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let q = i; q <= j; q++) r[s[q][1]] = (i + j) / 2; i = j + 1; } return r; };
function pearson(a, b) { const x = prom(a), y = prom(b); let p = 0, q = 0, r = 0; a.forEach((v, i) => { p += (v - x) * (b[i] - y); q += (v - x) ** 2; r += (b[i] - y) ** 2; }); return q && r ? p / Math.sqrt(q * r) : 0; }
const erfc = x => { const t = 1 / (1 + .3275911 * x); return t * (.254829592 + t * (-.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-x * x); };
// Diferencia de cada día con lo que era normal en su mes (dos semanas antes y dos después).
const sinTendencia = v => v.map((y, i) => { if (y == null) return null; const l = v.slice(Math.max(0, i - 14), i + 15).filter(x => x != null); return l.length >= 8 ? y - prom(l) : null; });
const fuenteTxt = () => { const l = Object.keys(S.meta.intervals?.days || {}).filter(d => zd(d).vfc != null || zd(d).h != null).sort(); return l.length ? `Las horas de sueño, su nota, la VFC y el pulso en reposo son del Amazfit desde el ${fd(l[0])}. Lo anterior y las noches que le falten son del Garmin, corregidas con la diferencia que suele haber entre los dos relojes. La hora de acostarte, las fases del sueño y el estrés solo los da el Garmin.` : 'El sueño, la VFC y el pulso son los de tu Garmin.'; };
const plano = (B, k) => B.dt[k] || (B.dt[k] = VAR[k].raro ? B.v[k] : sinTendencia(B.v[k]));
function pares(x, y, lag, desde = 0) { const P = []; for (let i = desde; i < x.length; i++) { const b = y[i + lag]; if (x[i] != null && b != null) P.push([x[i], b, i]); } return P; }
/** r de Spearman con su margen. La muestra útil baja si los días seguidos se parecen entre sí. */
function mide(P) {
  const n = P.length; if (n < 8) return {n}; const a = P.map(p => p[0]), b = P.map(p => p[1]), r = tope(pearson(rangos(a), rangos(b)), -.999, .999), eco = k => { const l = []; for (let i = 1; i < n; i++) if (P[i][2] - P[i - 1][2] === 1) l.push([P[i - 1][k], P[i][k]]); return l.length > 10 ? pearson(l.map(q => q[0]), l.map(q => q[1])) : 0; };
  const e = eco(0) * eco(1), ne = Math.min(n, n * (1 - e) / (1 + e)), se = 1 / Math.sqrt(Math.max(1, ne - 3)), z = Math.atanh(r), p = erfc(Math.abs(z) / se / Math.SQRT2), mx = prom(a), my = prom(b), den = a.reduce((s, v) => s + (v - mx) ** 2, 0), m = den ? a.reduce((s, v, i) => s + (v - mx) * (b[i] - my), 0) / den : 0, H = n >= 40 ? [P.slice(0, n >> 1), P.slice(n >> 1)].map(Q => pearson(rangos(Q.map(q => q[0])), rangos(Q.map(q => q[1])))) : [];
  return {n, ne, r, p, lo: Math.tanh(z - 1.96 * se), hi: Math.tanh(z + 1.96 * se), m, rec: {a: my - m * mx, b: m}, doble: H.length === 2 && H.every(h => h * r > 0 && Math.abs(h) > .05)};
}

/* ---- Qué se mide. k = salto que se cuenta en las frases; red = redondeo de los tramos ---- */
const VAR = {
  bed: {n: 'Hora de acostarte', s: 'te acuestas', f: hhmm, d: minTxt, k: 60, red: 30, paso: 120, noc: 1, mas: 'más tarde', menos: 'antes', x: 'Cada hora que te acuestas más tarde'},
  h: {n: 'Horas de sueño', s: 'duermes', f: v => hm(v), d: v => minTxt(v * 60), k: 1, red: .5, paso: 2, noc: 1, x: 'Cada hora más de sueño'},
  up: {n: 'Hora de levantarte', s: 'te levantas', f: hhmm, d: minTxt, k: 60, red: 30, paso: 120, noc: 1, mas: 'más tarde', menos: 'antes', x: 'Cada hora que te levantas más tarde'},
  prof: {n: 'Sueño profundo', f: v => hm(v), d: v => minTxt(v * 60), k: 1, red: .25, noc: 1, x: 'Cada hora más de sueño profundo'},
  rem: {n: 'Sueño REM', f: v => hm(v), d: v => minTxt(v * 60), k: 1, red: .25, noc: 1, x: 'Cada hora más de sueño REM'},
  n: {n: 'Nota del sueño', s: 'tu nota de sueño', f: v => num(v, 0), d: v => `${num(Math.abs(v))} puntos`, k: 10, red: 5, noc: 1, x: 'Cada 10 puntos más de nota de sueño'},
  vfc: {n: 'Variabilidad (VFC)', s: 'tu VFC', f: v => `${num(v, 0)} ms`, d: v => `${num(Math.abs(v))}\u00a0ms`, k: 10, red: 5, noc: 1, x: 'Cada 10 ms más de VFC'},
  fc: {n: 'Pulso en reposo', s: 'tu pulso en reposo', f: v => `${num(v, 0)}`, d: v => `${num(Math.abs(v))}\u00a0ppm`, k: 5, red: 1, noc: 1, x: 'Cada 5 pulsaciones más en reposo'},
  es: {n: 'Estrés del día', s: 'tu estrés', f: v => num(v, 0), d: v => `${num(Math.abs(v))} puntos`, k: 10, red: 5, x: 'Cada 10 puntos más de estrés'},
  pasos: {n: 'Pasos', f: v => `${num(v / 1000)}k`, d: v => `${num(Math.round(Math.abs(v) / 100) * 100, 0)} pasos`, k: 5000, red: 1000, x: 'Cada 5.000 pasos más'},
  kcal: {n: 'Calorías activas', f: v => num(v, 0), d: v => `${num(Math.round(Math.abs(v) / 10) * 10, 0)} kcal`, k: 200, red: 50, x: 'Cada 200 calorías más'},
  load: {n: 'Carga del entreno', s: 'tu carga de entreno', f: v => num(v, 0), d: v => `${num(Math.abs(v), 0)} puntos`, k: 100, red: 10, x: 'Cada 100 puntos más de carga', cero: 'sin entreno'},
  tr: {n: 'Entrenar ese día', f: v => v ? 'sí' : 'no', d: v => `${num(Math.abs(v) * 100, 0)} puntos`, k: 1, bin: 1, x: 'El día que entrenas'},
  ef: {n: 'Ritmo a 150 ppm', f: v => pace(v), d: v => `${num(Math.abs(v), 0)} s por km`, k: 10, red: 10, paso: 30, raro: 1, x: 'Cada 10 segundos más lento'},
  hoo: {n: 'Cansancio que apuntas', s: 'el cansancio que apuntas', f: v => num(v, 0), d: v => `${num(Math.abs(v))} puntos`, k: 5, red: 2, raro: 1, x: 'Cada 5 puntos más de cansancio'},
  tar: {n: 'Tareas hechas', f: v => num(v, 0), d: v => `${num(Math.abs(v))} tareas`, k: 3, red: 1, x: 'Cada 3 tareas más'},
  pag: {n: 'Páginas leídas', f: v => num(v, 0), d: v => `${num(Math.abs(v), 0)} páginas`, k: 10, red: 5, x: 'Cada 10 páginas más'},
  foc: {n: 'Minutos de Modo foco', f: v => num(v, 0), d: v => `${num(Math.abs(v), 0)} min`, k: 45, red: 15, x: 'Cada 45 minutos más de Modo foco'}};

/* ---- Las relaciones que se ponen a prueba. s = signo que se esperaba; si = frase cuando se cumple; h = qué hacer ---- */
const REL = [
  {id: 'bedtr', x: 'bed', y: 'tr', l: 0, s: -1, q: '¿Acostarte tarde te quita entrenos?', si: 'Cuanto más tarde te acuestas, menos entrenas al día siguiente', h: 'Pon una hora tope para acostarte la víspera de cada entreno del plan.'},
  {id: 'upbed', x: 'up', y: 'bed', l: 1, s: 1, q: '¿Levantarte tarde retrasa la noche siguiente?', si: 'Si te levantas tarde, te acuestas tarde', h: 'Para acostarte antes, empieza por la hora de levantarte: es la que puedes fijar con un despertador.'},
  {id: 'bedh', x: 'bed', y: 'h', l: 0, s: -1, q: '¿Acostarte tarde te hace dormir menos?', si: 'Acostarte tarde no se compensa durmiendo más por la mañana', h: 'Mira la hora de acostarte antes que las horas totales.'},
  {id: 'loadvfc', x: 'load', y: 'vfc', l: 1, s: -1, q: '¿Cuánto te cuesta recuperar un entreno?', si: 'Un entreno duro se nota esa misma noche', h: 'Después de una sesión dura, el día siguiente suave o libre. Tu plan ya lo hace.'},
  {id: 'esvfc', x: 'es', y: 'vfc', l: 1, s: -1, q: '¿Un día de estrés se nota por la noche?', si: 'Los días de más estrés duermes menos recuperado', h: 'Tras un día así, baja la intensidad del siguiente. El reloj saca los dos datos del pulso, así que en parte miden lo mismo.'},
  {id: 'hes', x: 'h', y: 'es', l: 0, s: -1, q: '¿Dormir más te baja el estrés del día?', si: 'Los días que duermes más, tu estrés baja', h: 'En exámenes, una hora más de sueño también cuenta.'},
  {id: 'hfc', x: 'h', y: 'fc', l: 0, s: -1, q: '¿Dormir más te baja el pulso en reposo?', si: 'Las noches que duermes más, tu pulso en reposo es más bajo', h: 'Si una mañana sale alto, mira primero cuánto has dormido.'},
  {id: 'pasosbed', x: 'pasos', y: 'bed', l: 1, s: -1, q: '¿Moverte más te acuesta antes?', si: 'Los días que te mueves más, te acuestas antes', h: 'Un paseo largo es una buena ayuda los días que no toca entrenar.'},
  {id: 'loadh', x: 'load', y: 'h', l: 1, s: 1, q: '¿Entrenar te hace dormir más?', si: 'Los días que entrenas duermes más', h: 'Otro motivo para no saltarte los días de plan.'},
  {id: 'loadn', x: 'load', y: 'n', l: 1, s: 1, q: '¿Entrenar mejora la nota del sueño?', si: 'Los días que entrenas duermes mejor', h: ''},
  {id: 'loadfc', x: 'load', y: 'fc', l: 1, s: 1, q: '¿Un entreno te sube el pulso en reposo?', si: 'Un entreno duro te sube algo el pulso en reposo', h: ''},
  {id: 'htr', x: 'h', y: 'tr', l: 0, s: 1, q: '¿Dormir más te hace entrenar más?', si: 'Los días que duermes más, entrenas más', h: 'Protege el sueño la víspera de los días de plan.'},
  {id: 'hef', x: 'h', y: 'ef', l: 0, s: -1, q: '¿Corres mejor si duermes más?', si: 'Corres más rápido, al mismo pulso, cuando duermes más', h: ''},
  {id: 'vfcef', x: 'vfc', y: 'ef', l: 0, s: -1, q: '¿Una VFC alta anuncia una buena carrera?', si: 'Corres mejor los días de VFC alta', h: ''},
  {id: 'hoofc', x: 'hoo', y: 'load', l: 0, s: -1, q: '¿Lo que apuntas en Cuerpo predice cuánto entrenas?', si: 'Los días que te notas cansado entrenas menos', h: ''},
  {id: 'fcvfc', x: 'fc', y: 'vfc', l: 0, s: -1, q: '¿Con el pulso más alto te baja la variabilidad?', si: 'Las noches de pulso más alto, tu variabilidad es más baja', h: 'Mira las dos juntas: si suben las pulsaciones y baja la VFC varios días seguidos, toca descansar.', nota: 'Las dos salen de los mismos latidos, así que en parte es normal que vayan juntas.'},
  {id: 'bedvfc', x: 'bed', y: 'vfc', l: 0, s: -1, q: '¿Acostarte tarde te baja la variabilidad?', si: 'Las noches que te acuestas tarde, recuperas peor', h: 'Es lo más fácil de mover: adelanta media hora y mira qué pasa en dos semanas.'},
  {id: 'htar', x: 'h', y: 'tar', l: 0, s: 1, q: '¿Dormir más te hace acabar más tareas?', si: 'Los días que duermes más, acabas más tareas', h: ''},
  {id: 'trtar', x: 'tr', y: 'tar', l: 0, s: 1, q: '¿Los días que entrenas haces más cosas?', si: 'Los días que entrenas también acabas más tareas', h: ''},
  {id: 'pagbed', x: 'pag', y: 'bed', l: 1, s: -1, q: '¿Leer te acuesta antes?', si: 'Los días que lees, te acuestas antes', h: ''},
  {id: 'hfoc', x: 'h', y: 'foc', l: 0, s: 1, q: '¿Dormir más te hace concentrarte más?', si: 'Los días que duermes más, haces más Modo foco', h: ''}];
const NIV = {3: ['Se sostiene', 'n3'], 2: ['Indicio', 'n2'], 1: ['No se ve', 'n1'], 0: ['Faltan datos', 'n0']}, MINP = 30;
const mn = v => num(v, 2).replace('-', '−');
const fuerza = r => { r = Math.abs(r); return r < .2 ? 'leve' : r < .5 ? 'moderada' : 'fuerte'; };
function relaciones() {
  const B = base(); if (B.R) return B.R;
  const R = REL.map(q => { const P = pares(plano(B, q.x), plano(B, q.y), q.l), C = pares(B.v[q.x], B.v[q.y], q.l); return {...q, ...mide(P), P, C}; });
  // Benjamini-Hochberg: al probar varias a la vez, alguna saldría por azar; se exige más a cada una.
  const T = R.filter(r => r.n >= MINP).sort((a, b) => a.p - b.p); let ok = -1; T.forEach((r, i) => { if (r.p <= .05 * (i + 1) / T.length) ok = i; }); T.forEach((r, i) => { r.bh = i <= ok; });
  R.forEach(r => { r.niv = r.n < MINP ? 0 : r.bh && r.doble && Math.abs(r.r) >= .12 ? 3 : r.p < .05 ? 2 : 1; });
  return B.R = R.sort((a, b) => b.niv - a.niv || Math.abs(b.r || 0) - Math.abs(a.r || 0));
}
const rel = id => relaciones().find(r => r.id === id);
/** Efecto en una frase: «Cada hora que te acuestas más tarde, duermes 16 min menos». */
function efecto(r) {
  const X = VAR[r.x], Y = VAR[r.y], v = r.m * X.k, up = v > 0, q = Y.d(v).replace(/^1 puntos/, '1 punto'), mm = up ? 'más' : 'menos', cu = !r.l ? '' : Y.noc ? X.noc ? ' la noche siguiente' : ' esa noche' : X.noc ? ' un día después' : ' al día siguiente';
  const T = {tr: `la probabilidad de entrenar ese día ${up ? 'sube' : 'baja'} ${q}`, bed: `te acuestas ${q} ${up ? 'más tarde' : 'antes'}`, up: `te levantas ${q} ${up ? 'más tarde' : 'antes'}`, h: `duermes ${q} ${mm}`, prof: `tienes ${q} ${mm} de sueño profundo`, rem: `tienes ${q} ${mm} de sueño REM`, pasos: `das ${q} ${mm}`, kcal: `gastas ${q} ${mm}`, tar: `acabas ${q} ${mm}`, pag: `lees ${q} ${mm}`, foc: `haces ${q} ${mm} de Modo foco`, ef: `corres ${q} más ${up ? 'lento' : 'rápido'} al mismo pulso`};
  return `${X.x}, ${T[r.y] || `${Y.s} ${up ? 'sube' : 'baja'} ${q}`}${cu}.`;
}
/** Tramos de la primera medida, con lo que pasa de media en cada uno. */
function tramos(r) {
  const X = VAR[r.x], Y = VAR[r.y], B = base(), y = Y.bin || Y.raro ? B.v[r.y] : plano(B, r.y), P = r.C.map(([a, , i]) => [a, y[i + r.l]]).filter(p => p[1] != null); if (P.length < 12) return [];
  const g = [], red = v => Math.round(v / X.red) * X.red, f = v => r.x === 'pasos' ? num(v / 1000) : X.f(v).replace(/ h 00$/, ' h'), de = (a, b) => { const u = / (ms|h)$/.exec(b)?.[0]; return `${u && a.endsWith(u) ? a.slice(0, -u.length) : a} a ${b}`; };
  if (X.bin) g.push(['no', a => !a], ['sí', a => !!a]);
  else { const base0 = X.cero ? P.filter(p => p[0] > 0) : P, c = [...new Set((X.cero ? [.33, .67] : P.length < 80 ? [.33, .67] : [.25, .5, .75]).map(q => red(cuantil(base0.map(p => p[0]), q))))].filter((v, i, l) => v > (X.cero ? 0 : -1e9) && (!i || v > l[i - 1])); if (X.cero) g.push([X.cero, a => !a]); if (!c.length) return [];
    g.push([`${r.x === 'bed' || r.x === 'up' ? 'antes de las' : 'menos de'} ${f(c[0])}`, a => (!X.cero || a > 0) && a < c[0]]); for (let i = 1; i < c.length; i++) g.push([de(f(c[i - 1]), f(c[i])), a => a >= c[i - 1] && a < c[i]]); g.push([`${r.x === 'bed' || r.x === 'up' ? 'desde las' : 'más de'} ${f(c.at(-1))}`, a => a >= c.at(-1)]); }
  const m = Y.raro ? prom(P.map(p => p[1])) : 0; return g.map(([t, ok]) => { const l = P.filter(p => ok(p[0])); return {t: r.x === 'pasos' ? t + ' mil' : t, n: l.length, v: l.length ? prom(l.map(p => p[1])) - (Y.bin ? 0 : m) : 0}; }).filter(b => b.n >= 5);
}
const firma = (y, v) => VAR[y].bin ? `${num(v * 100, 0)}\u00a0%` : `${sgn(Math.round(v * 100))}${VAR[y].d(v).replace(' puntos', '').replace(' s por km', ' s').replace(' pasos', '')}`;
const pieR = (r, ok) => `${plural(r.n, 'día', 'días')}, ${ok > 1 ? `relación ${fuerza(r.r)} (r = ${mn(r.r)})` : `r = ${mn(r.r)}`}`, mi1 = t => t[0].toLowerCase() + t.slice(1);
function relSheet(id) {
  const r = rel(id); if (!r) return; const X = VAR[r.x], Y = VAR[r.y], T = r.niv ? tramos(r) : [], N = NIV[r.niv];
  sheet(`<h2>${r.q}</h2><div class="row"><span class="nv ${N[1]}">${N[0]}</span>${r.niv ? `<span class="mut sm">${pieR(r, r.niv)}</span>` : ''}</div>
  ${r.niv ? `<p><b>${r.niv > 1 ? (r.r * r.s > 0 ? r.si : 'Pasa lo contrario de lo que se espera') + '.' : 'En tus datos no aparece.'}</b> ${r.niv > 1 ? efecto(r) : 'Puede existir y ser demasiado pequeño para verlo, pero no es lo que marca tus días.'}</p>${T.length > 1 ? `<div><h3>${Y.n}${Y.bin ? ', de media' : ', diferencia con tu normal'}</h3><p class="mut sm" style="margin:4px 0 10px">Según: ${mi1(X.n)}</p>${tramosG(T, Y.bin, v => firma(r.y, v))}</div>` : ''}${Y.bin ? '' : `<div><h3>Día a día</h3><p class="mut sm" style="margin:4px 0 10px">Hacia arriba, ${mi1(Y.n)}. Hacia la derecha, ${mi1(X.n)}.</p>${nube(r.C.map(([a, b, i]) => [a, b, base().xs[i]]), X, Y, mide(r.C).rec)}</div>`}${r.niv > 1 && r.h ? `<p><b>Qué hacer:</b> ${r.h}</p>` : ''}${r.nota ? `<p class="mut sm">${r.nota}</p>` : ''}
  <details class="mt0"><summary>Cómo de seguro es</summary><p class="mut sm">Margen de r al 95 %: de ${mn(r.lo)} a ${mn(r.hi)}. ${r.doble ? 'Sale en las dos mitades de tu historial.' : 'No sale igual en las dos mitades de tu historial.'} ${r.bh ? 'Aguanta el ajuste por haber probado varias a la vez.' : 'No aguanta el ajuste por haber probado varias a la vez.'} ${VAR[r.x].raro || VAR[r.y].raro ? '' : 'Cada día se compara con lo normal en su mes, para que no cuente un cambio de temporada. '}Que dos cosas vayan juntas no prueba que una cause la otra.</p></details>`
  : `<p>Hay ${plural(r.n, 'día', 'días')} con los dos datos y hacen falta ${MINP}. ${r.x === 'hoo' ? 'Apunta cómo te notas en Cuerpo unos segundos al día y saldrá solo.' : 'Saldrá solo cuando los haya.'}</p>`}
  <button class="btn" data-a="close">Cerrar</button>`);
}

/* ---------- Conclusiones: lo que dicen los datos juntos, de lo más urgente a lo menos ---------- */
// Entrenar según la hora de acostarse, en los últimos 100 días: el corte es tu mediana, redondeada a la hora.
function noches100() { const B = base(), P = pares(B.v.bed, B.v.tr, 0, Math.max(0, B.xs.length - 101)); if (P.length < 40) return null; const c = Math.round(cuantil(P.map(p => p[0]), .5) / 60) * 60, a = P.filter(p => p[0] < c), b = P.filter(p => p[0] >= c); const Q = pares(B.v.bed, B.v.tr, 0), bl = []; for (let k = B.xs.length - 60; k > -30; k -= 60) { const l = Q.filter(p => p[2] >= k && p[2] < k + 60), x = l.filter(p => p[0] < c), y = l.filter(p => p[0] >= c); if (x.length >= 5 && y.length >= 5) bl.push(prom(x.map(p => p[1])) > prom(y.map(p => p[1]))); }
  return a.length < 12 || b.length < 12 ? null : {bl: [bl.filter(Boolean).length, bl.length], c, a: prom(a.map(p => p[1])), b: prom(b.map(p => p[1])), na: a.length, nb: b.length}; }
function parones(min = 7) { const B = base(), l = []; let u = null; B.xs.forEach((d, i) => { if (!B.v.tr[i]) return; if (u != null && i - u > min) l.push({d: add(B.xs[u], 1), f: add(d, -1), n: i - u - 1}); u = i; }); const hoy = B.xs.length - 1; if (u != null && hoy - u > min) l.push({d: add(B.xs[u], 1), f: B.t, n: hoy - u, ya: 1}); return l; }
function rachaSem() { const B = base(), m0 = mon(B.t), W = []; for (let m = add(mon(B.xs[0]), 7); m < m0; m = add(m, 7)) W.push({m, n: entrenosDe(m).length}); const P = (ok) => { const l = W.slice(0, -1).map((w, i) => [w.n >= 3, W[i + 1].n >= 3]).filter(x => x[0] === ok); return {n: l.length, p: prom(l.map(x => +x[1]))}; }; return {W, si: P(true), no: P(false), ok: W.filter(w => w.n >= 3).length}; }
function conclusiones() {
  const B = base(); if (B.Z) return B.Z; const Z = [], put = (g, w, t, x, h, go) => Z.push({g, w, t, x, h, go}); if (B.nn < 20) return B.Z = [];
  const v = normal('vfc'), f = normal('fc'), bd = normal('bed'), I = IND;
  if (v.viejo) put(3, 1, `Sin datos de recuperación desde hace ${v.viejo} días`, 'El reloj no ha mandado noches nuevas.', 'Póntelo para dormir y abre su aplicación para que sincronice.', 'ind:vfc');
  else if (v.b && v.lado < 0) put(2, 10, `Tu cuerpo lleva ${plural(v.dias, 'día', 'días')} recuperando peor de lo normal`, `La VFC va por ${I.vfc.f(v.u)} de media, cuando lo tuyo es ${num(v.b[0], 0)} a ${num(v.b[1], 0)}.${f.lado > 0 ? ` El pulso en reposo lo confirma: ${I.fc.f(f.u)}, y lo tuyo es ${num(f.b[0], 0)} a ${num(f.b[1], 0)}.` : ''}`, `Suele venir de dormir poco o a deshoras, estrés, alcohol o un virus. ${bd.lado > 0 ? 'Lo que más se ha movido es la hora de acostarte, así que empieza por ahí. ' : ''}Mientras siga así, rodajes suaves y fuerza sin llegar al fallo. Si te notas mal o no remonta en un par de semanas, coméntalo con un médico.`, 'ind:vfc');
  else if (v.b && v.lado > 0) put(0, 6, 'Estás recuperando mejor que casi todo el año', `VFC de ${I.vfc.f(v.u)} de media en 7 noches; lo tuyo es ${num(v.b[0], 0)} a ${num(v.b[1], 0)}.`, 'Buen momento para las sesiones fuertes del plan.', 'ind:vfc');
  else if (v.b) put(0, 2, 'Tu recuperación está en tu normal', `VFC de ${I.vfc.f(v.u)} y pulso en reposo de ${I.fc.f(f.u)}.`, 'Sigue el plan como está.', 'ind:vfc');
  const n = noches100(), r = rel('bedtr'), up = rel('upbed'); if (n && n.a - n.b > .15 && r?.niv > 1 && r.r < 0 && n.bl[0] >= n.bl[1] * .6) put(1, 9, `Si te acuestas antes de las ${hhmm(n.c)}, entrenas más`, `En los últimos 100 días entrenaste el ${num(n.a * 100, 0)} % de los días en que te acostaste antes de esa hora y el ${num(n.b * 100, 0)} % de los demás. ${n.bl[1] > 2 ? `Se repite en ${n.bl[0]} de los ${n.bl[1]} últimos bloques de dos meses, casi siempre con menos diferencia.` : ''}`, `${bd.u ? `Esta semana te acuestas a las ${hhmm(bd.u)} de media. ` : ''}${up?.niv === 3 && up.r > 0 ? `Empieza por madrugar: cada hora que te levantas antes, te acuestas unos ${minTxt(up.m * 60)} antes.` : 'Prueba a adelantarlo media hora esta semana.'}`, 'rel:bedtr');
  const P = S.meta.plan, mp = pasada(); if (P?.date > B.t && mp) { const q = diff(P.date, B.t), e = add(mp.t.slice(0, 10), -q), a = kmEn(e, 28), b = kmEn(B.t, 28), V = vos(), dv = V[B.ix[e]] && V.at(-1) ? V.at(-1) - V[B.ix[e]] : null; if (e >= B.xs[0] && a > 20 && b < a * .7 && q > 21) put(1, 8, 'Te faltan kilómetros, no motor', `A ${q} días de la otra maratón llevabas ${num(a, 0)} km en cuatro semanas; ahora, ${num(b, 0)}.${dv != null ? ` El VO₂ máx apenas cambia: ${num(V[B.ix[e]])} entonces y ${num(V.at(-1))} ahora.` : ''}`, 'Suma salidas, no velocidad. Lo que toca es no saltarse las carreras suaves del plan.', 'et:carrera'); else if (e >= B.xs[0] && b >= a && a > 20) put(0, 5, 'Vas por delante de tu otra maratón', `${num(b, 0)} km en cuatro semanas; entonces eran ${num(a, 0)}.`, 'No hace falta añadir nada al plan.', 'et:carrera'); }
  const p = parones(), dt = p.reduce((s, x) => s + x.n, 0), mx = p.reduce((a, x) => x.n > a.n ? x : a, {n: 0}); if (p.length >= 3) { const u = p.at(-1); put(u.ya ? 2 : 1, u.ya ? 9.5 : 7, u.ya ? `Llevas ${u.n} días sin entrenar` : `${p.length} parones de una semana o más en ${num(B.xs.length / 30.4, 0)} meses`, u.ya ? `Desde el ${fd(u.d)}. En ${num(B.xs.length / 30.4, 0)} meses van ${p.length} parones de una semana o más: ${dt} días en total.` : `Suman ${dt} días. El más largo, ${mx.n} días desde el ${fd(mx.d)}.`, 'Regla sencilla: que nunca pasen 6 días. Con una sesión corta de 20 minutos basta para no romper la racha.', 'et:analisis'); }
  const l = rel('loadvfc'); if (l?.niv > 1 && l.r < 0) { const T = tramos(l).at(-1); const q = mide(pares(plano(B, 'load'), plano(B, 'vfc'), 2)); if (T?.v < 0) put(3, 4, q.p > .05 ? 'Un entreno duro te cuesta una noche' : 'Un entreno duro te cuesta más de una noche', `Tras los de carga alta (${T.t}), tu VFC baja ${VAR.vfc.d(T.v)} esa noche.${q.p > .05 ? ' A la segunda ya no se nota.' : ' En la segunda todavía se nota.'}`, 'El día después de la tirada larga o de los ritmos, algo suave o libre.', 'rel:loadvfc'); }
  const X = series(28), pi = GRU[2][1].reduce((a, k) => a + (X.pr[k] || 0), 0); if (X.tot >= 20 && pi / X.tot < .2) put(1, 6.5, 'La pierna va muy por detrás', `${pi ? `Solo ${nser(pi)}` : 'Ninguna serie'} de ${num(X.tot)} en 28 días.`, 'Con una maratón por delante, la fuerza de pierna es de lo que más protege. El plan la mete una vez por semana: que no sea la que te saltes.', 'et:fuerza');
  return B.Z = Z.sort((a, b) => b.w - a.w);
}
const conclu = (Z, tri) => `<ol class="cq ${tri ? 'tri' : ''}">${Z.map(z => `<li><span class="sv v${z.g}"><i></i>${['Bien', 'Por mejorar', 'Atención', 'A saber'][z.g]}</span><h3>${z.t}</h3><p>${z.x}</p>${z.h ? `<p class="qh"><b>Qué hacer.</b> ${z.h}</p>` : ''}<button class="lk" data-a="conc" data-v="${z.go}">Ver los datos</button></li>`).join('')}</ol>`;
function concluCard(n) { const Z = conclusiones(); if (!Z.length) return ''; return `<section class="card"><header><h2>${n ? 'Lo más importante ahora' : 'Conclusiones'}</h2><span>${n ? '' : `${base().nn} noches`}</span></header>${conclu(n ? Z.slice(0, n) : Z, n)}${n && Z.length > n ? `<button class="btn" data-a="et" data-v="analisis">Ver las ${Z.length} conclusiones</button>` : ''}</section>`; }

/* ---------- La pestaña ---------- */
function recupCard() {
  const B = base(), v = normal('vfc'), f = normal('fc'), n0 = Math.max(0, B.xs.length - (S.rr || 180)), xs = B.xs.slice(n0), c = x => x.slice(n0).map(y => y == null ? null : Math.round(y * 10) / 10); if (!v.b || !f.b) return '';
  return `<section class="card"><header><h2>Recuperación</h2><span>media de 7 noches</span></header><p class="mut sm" style="margin-bottom:-6px">Variabilidad del pulso (VFC), en ms. Mejor arriba.</p>${graf('rv', {xs, s: [{n: 'VFC', v: c(v.v), c: 'q-a'}], banda: v.b, h: 130, fy: x => num(x)})}<p class="mut sm" style="margin-bottom:-6px">Pulso en reposo, en ppm. Mejor abajo.</p>${graf('rf', {xs, s: [{n: 'Pulso en reposo', v: c(f.v), c: 'q-b'}], banda: f.b, h: 130, fy: x => num(x)})}<div class="chips">${[[90, '3 meses'], [180, '6 meses'], [400, 'Todo']].map(([k, t]) => `<button class="chip" data-a="rr" data-v="${k}" aria-pressed="${(S.rr || 180) === k}">${t}</button>`).join('')}</div><p class="mut sm">La franja es tu normal del último año, sin contar el último mes.</p></section>`;
}
function relCard() {
  const R = relaciones(), F = R.filter(r => r.niv > 1), N = R.filter(r => r.niv === 1), D0 = R.filter(r => !r.niv), fila = r => `<li><button data-a="rel" data-v="${r.id}"><span class="tx">${r.niv > 1 ? r.si : r.q}<small>${r.niv > 1 ? efecto(r) : r.niv ? 'No aparece en tus datos' : `${r.n} de ${MINP} días`}</small></span>${r.niv ? `<span class="rb" aria-hidden="true"><i style="${`${r.r < 0 ? 'right' : 'left'}:50%;width:${Math.min(1, Math.abs(r.r) / .6) * 50}%`}"></i></span>` : ''}<span class="nv ${NIV[r.niv][1]}">${NIV[r.niv][0]}</span></button></li>`;
  return `<section class="card"><header><h2>Qué va con qué</h2><span>${R.length} relaciones a prueba</span></header><p class="mut">Cada una compara cientos de días tuyos. La barra dice cuánto van juntas: a la derecha suben a la vez, a la izquierda una sube cuando la otra baja. Toca para ver los datos.</p><ul class="rl">${F.map(fila).join('')}</ul>${N.length ? `<h3>Lo que no se ve</h3><p class="mut sm" style="margin-top:-8px">También sirve: aquí no hace falta que te obsesiones.</p><ul class="rl">${N.map(fila).join('')}</ul>` : ''}${D0.length ? `<h3>Faltan datos</h3><ul class="rl">${D0.map(fila).join('')}</ul>` : ''}<p class="mut sm">Que dos cosas vayan juntas no prueba que una cause la otra. La batería corporal no se cruza porque Garmin la calcula con el propio sueño.</p></section>`;
}
function constCard() {
  const B = base(), R = rachaSem(), p = parones(), dd = [0, 0, 0, 0, 0, 0, 0], W = R.W.slice(-52); B.xs.forEach((d, i) => { if (B.v.tr[i]) dd[dow(d)]++; }); const tot = dd.reduce((a, x) => a + x, 0); if (tot < 10) return ''; const mx = Math.max(...dd), ji = dd.reduce((s, n) => s + (n - tot / 7) ** 2 / (tot / 7), 0), mj = dd.indexOf(mx), pj = dd.indexOf(Math.min(...dd));
  return `<section class="card" id="constancia"><header><h2>Tu constancia</h2><span>${plural(W.length, 'semana', 'semanas')}</span></header><div class="facts f3"><div><b>${R.ok} de ${R.W.length}</b><span>semanas con 3 o más</span></div><div><b>${p.length}</b><span>pausas de 7 días o más</span></div></div><div class="cw" role="img" aria-label="Entrenos de cada semana en el último año">${W.map(w => `<i class="l${Math.min(3, Math.ceil(w.n / 1.5))}" title="Semana del ${fd(w.m)}: ${plural(w.n, 'entreno', 'entrenos')}">${w.n || ''}</i>`).join('')}</div><div class="row sp mut sm"><span>${fd(W[0].m)} ${W[0].m.slice(0, 4)}</span><span>${fd(W.at(-1).m)}</span></div>
  ${R.si.n >= 6 && R.no.n >= 6 && R.si.p - R.no.p > .15 ? `<p><b>Una buena semana tira de la siguiente.</b> Tras una con 3 entrenos o más, repites el ${num(R.si.p * 100, 0)} % de las veces. Tras una floja, solo llegas a 3 el ${num(R.no.p * 100, 0)} %.</p>` : ''}
  <h3>Qué día entrenas</h3><div class="vb" style="height:120px">${dd.map((n, i) => `<div class="${i === mj && ji > 12.6 ? 'n' : ''}" title="${cap(DL[i])}: ${n}"><em>${num(n / tot * 100, 0)} %</em><i style="height:${n / mx * 72}px"></i><span>${DS[i]}</span></div>`).join('')}</div>${ji > 12.6 ? `<p class="mut sm">El ${DL[mj]} es tu día más fiable y el ${DL[pj]}, el que menos.</p>` : `<p class="mut sm">No tienes un día fijo: las diferencias son pequeñas y pueden ser azar. Fijar dos ayuda a no decidirlo cada vez.</p>`}</section>`;
}
// Parejas en las que Garmin calcula una con la otra, o que miden lo mismo: van juntas por construcción.
const GEM = ['h n', 'n rem', 'n prof', 'kcal pasos', 'kcal load', 'h rem', 'h prof', 'fc vfc', 'es vfc', 'es fc', 'bed h', 'h up'], gem = (x, y) => GEM.includes([x, y].sort().join(' '));
const EXV = ['bed', 'h', 'up', 'prof', 'rem', 'n', 'vfc', 'fc', 'es', 'pasos', 'kcal', 'load', 'ef', 'hoo', 'tar', 'pag', 'foc'];
function explorar() {
  const x = EXV.includes(S.exx) ? S.exx : 'up', y = EXV.includes(S.exy) ? S.exy : 'pasos', l = S.exl ?? 0, n = S.exn || 400, B = base(), d0 = Math.max(0, B.xs.length - n); return {x, y, l, n, P: pares(plano(B, x), plano(B, y), l, d0), C: pares(B.v[x], B.v[y], l, d0)};
}
function explorCard() {
  const E = explorar(), X = VAR[E.x], Y = VAR[E.y], sel = (id, v) => `<select data-c="ex" data-v="${id}" aria-label="${id === 'exx' ? 'Primera medida' : 'Segunda medida'}">${EXV.map(k => `<option value="${k}" ${k === v ? 'selected' : ''}>${VAR[k].n}</option>`).join('')}</select>`, chip = (a, v, t, on) => `<button class="chip" data-a="${a}" data-v="${v}" aria-pressed="${on}">${t}</button>`;
  let out; if (E.x === E.y && !E.l) out = '<p class="mut">Elige dos medidas distintas.</p>'; else { const m = mide(E.P); if (m.n < MINP) out = `<p><span class="nv n0">Faltan datos</span></p><p class="mut">Hay ${plural(m.n, 'día', 'días')} con las dos medidas y hacen falta ${MINP}.</p>`; else { const ok = m.p < .05 && Math.abs(m.r) >= .1 ? 2 : 1, r = {x: E.x, y: E.y, l: E.l, ...m}; out = `<div class="row"><span class="nv ${NIV[ok][1]}">${NIV[ok][0]}</span><span class="mut sm">${pieR(m, ok)}</span></div>${nube(E.C.map(([a, b, i]) => [a, b, B0(i)]), X, Y, mide(E.C).rec)}<p>${ok > 1 ? `<b>${efecto(r)}</b> ` : '<b>No se ve relación.</b> '}${ok > 1 ? m.doble ? 'Sale en las dos mitades del periodo.' : 'Pero no sale igual en las dos mitades del periodo: con cuidado.' : ''}${ok > 1 && !E.l && gem(E.x, E.y) ? ' Ojo: estas dos salen en parte del mismo dato, así que es normal que vayan juntas.' : ''}</p><p class="mut sm">Hacia la derecha, ${mi1(X.n)}. Hacia arriba, ${mi1(Y.n)}. Si pruebas muchas parejas, alguna saldrá por azar: por eso aquí lo máximo es «Indicio».</p>`; } }
  const cu = Y.noc ? [X.noc ? 'La misma noche' : 'La noche de antes', 'La noche siguiente'] : [X.noc ? 'El día después de esa noche' : 'El mismo día', X.noc ? 'Un día más tarde' : 'El día siguiente'];
  return `<section class="card" id="explora"><header><h2>Cruza tú los datos</h2></header><div class="xs"><label>Cuando cambia ${sel('exx', E.x)}</label><label>¿qué pasa con…? ${sel('exy', E.y)}</label></div><div class="row"><div class="chips">${cu.map((t, i) => chip('exl', i, t, E.l === i)).join('')}</div><div class="chips">${[[90, '90 días'], [400, 'Todo']].map(([v, t]) => chip('exn', v, t, E.n === v)).join('')}</div></div>${out}</section>`;
}
const B0 = i => base().xs[i];
function viewAnalisis() {
  const B = base(); if (B.nn < 20) return card('Análisis', '', '<p>Hacen falta unas semanas de reloj para sacar conclusiones. Cuando haya al menos 20 noches, aparecerán aquí.</p>');
  return `${concluCard()}<div class="duo mt"><div>${relCard()}</div><div>${impactoCard()}${recupCard()}${constCard()}${explorCard()}</div></div><p class="mut sm mt">Hecho con ${B.nn} noches y ${B.v.load.filter(Boolean).length} días de entreno desde el ${fd(B.xs[0])} de ${B.xs[0].slice(0, 4)}. ${fuenteTxt()} Orienta, no es un consejo médico.</p>`;
}
