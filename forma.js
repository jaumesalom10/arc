'use strict';
/* ---------- Forma: indicadores, curva de forma y fatiga con el plan por delante, este año contra el pasado y conclusiones ---------- */

/* Carga que dejará cada sesión del plan, según lo que te dejaron las tuyas más parecidas en minutos. */
function cargaPrev(s) {
  const A = acts().filter(a => carga(a)); if (s.k !== 'run') return mediana(A.filter(a => isGym(a.k)).slice(0, 15).map(carga)) || 10;
  const m = planMin(s), l = A.filter(a => isRun(a.k) && a.s > 900).map(a => [Math.abs(a.s / 60 - m), carga(a) / (a.s / 60)]).sort((a, b) => a[0] - b[0]).slice(0, 5); return (l.length ? mediana(l.map(x => x[1])) : 1.6) * m;
}
/* Forma = media de carga de 42 días; fatiga = de 7. Lo que falta del plan se proyecta como si se cumpliera entero. */
function forma() {
  const B = base(); if (B.F) return B.F; const P = S.meta.plan, fin = P ? add(P.weeks.at(-1).m, 6) : B.t, xs = [...B.xs], fut = {}; for (let d = add(B.t, 1); d <= fin && xs.length < 900; d = add(d, 1)) xs.push(d);
  if (P) P.weeks.forEach(w => { if (add(w.m, 6) >= B.t) planWeek(w.m).forEach(s => { if (!s.ok && s.date >= B.t) fut[s.date] = (fut[s.date] || 0) + cargaPrev(s); }); });
  let f = 0, g = 0; const F = [], G = [], T = []; xs.forEach(d => { T.push(f - g); const x = (B.C[d] || 0) + (fut[d] || 0); f += (x - f) / 42; g += (x - g) / 7; F.push(f); G.push(g); });
  return B.F = {xs, F, G, T, hoy: B.xs.length - 1, ix: Object.fromEntries(xs.map((d, i) => [d, i]))};
}
/* La última carrera de la misma distancia que la que preparas, para compararte contigo. */
function pasada() { const c = S.meta.plan, km = c?.km || 42.2; return acts().find(a => isRun(a.k) && a.d >= km * .97 && a.t.slice(0, 10) < (c?.date >= today() ? c.date : add(today(), 1))) || null; }
const kmEn = (d, n) => acts().filter(a => isRun(a.k) && a.t.slice(0, 10) <= d && a.t.slice(0, 10) > add(d, -n)).reduce((s, a) => s + a.d, 0);
const vos = () => { const B = base(); if (B.V) return B.V; const o = {...(S.meta.historia?.vo || {})}; acts().forEach(a => { const d = a.t.slice(0, 10); if (a.vo && isRun(a.k) && !o[d] && d > (Object.keys(S.meta.historia?.vo || {}).sort().at(-1) || '')) o[d] = a.vo; }); let u = null; return B.V = B.xs.map(d => u = o[d] ?? u); };

/* ---- Tu normal: donde has estado 8 de cada 10 días en el último año, sin contar el último mes ---- */
function normal(k, n = 7) { const B = base(), c = 'nor' + k + n; if (B[c]) return B[c]; const v = k === 'vo' ? vos() : k === 'F' ? forma().F.slice(0, B.xs.length) : movil(B.v[k], n), l = v.slice(-393, -28).filter(x => x != null), q = l.length >= 60 ? l : v.filter(x => x != null); let dias = 0; const b = q.length >= 20 ? [cuantil(q, .1), cuantil(q, .9)] : null, ui = v.findLastIndex(x => x != null), u = ui < 0 ? null : v[ui], viejo = ui >= 0 && v.length - 1 - ui > 3 ? v.length - 1 - ui : 0, lado = !b || u == null || viejo ? 0 : u < b[0] ? -1 : u > b[1] ? 1 : 0; if (lado) for (let i = v.length - 1; i >= 0 && v[i] != null && (lado < 0 ? v[i] < b[0] : v[i] > b[1]); i--) dias++; return B[c] = {v, b, u, lado, dias, viejo, med: prom(q)}; }
const IND = {
  forma: {n: 'Forma', k: 'F', f: v => num(v, 0), d: v => num(Math.abs(v), 0), bien: 1, x: 'La media de carga de tus últimos 42 días. Sube despacio, entrenando semanas seguidas. Garmin puntúa poco la fuerza, así que habla sobre todo de correr.'},
  vfc: {n: 'VFC, 7 noches', k: 'vfc', f: v => `${num(v, 0)}\u00a0ms`, d: v => `${num(Math.abs(v), 0)}\u00a0ms`, bien: 1, x: 'Lo que varía el tiempo entre latidos mientras duermes. Más alta suele ser más recuperado. Importa la media de la semana frente a tu normal, no una noche suelta.'},
  fc: {n: 'Pulso en reposo', k: 'fc', f: v => `${num(v, 0)}\u00a0ppm`, d: v => `${num(Math.abs(v), 0)}\u00a0ppm`, bien: -1, x: 'Media de 7 días. Baja con la forma y sube con el cansancio, el alcohol, el estrés o una infección.'},
  h: {n: 'Sueño', k: 'h', f: v => hm(v), d: v => minTxt(v * 60), bien: 1, x: 'Media de 7 noches.'},
  bed: {n: 'Te acuestas a las', k: 'bed', f: hhmm, d: minTxt, bien: -1, mas: 'más tarde', menos: 'antes', x: 'Media de 7 noches. En tus datos, es de las cosas que más mueven el día siguiente.'},
  es: {n: 'Estrés', k: 'es', f: v => num(v, 0), d: v => num(Math.abs(v), 0), bien: -1, x: 'Media de 7 días de la nota de estrés del reloj, de 0 a 100. Sale del pulso, no de lo que piensas.'},
  vo: {n: 'VO₂ máx', k: 'vo', f: v => num(v), d: v => num(Math.abs(v)), bien: 1, x: 'El oxígeno que tu cuerpo aprovecha a tope, estimado por Garmin al correr. Se mueve en meses, no en días.'}};
function indicador(id) {
  const I = IND[id], N = normal(I.k), v = N.v, u = N.u; if (u == null) return ''; const r = N.med, df = u - r, g = N.lado * I.bien, vs = N.viejo ? `último dato, hace ${N.viejo} días` : Math.abs(df) < (id === 'vo' ? .3 : id === 'h' ? .15 : id === 'bed' ? 8 : .8) ? 'como siempre' : `${I.d(df)} ${df > 0 ? I.mas || 'más' : I.menos || 'menos'}`;
  return `<button data-a="ind" data-v="${id}" data-t="${['forma', 'vo'].includes(id) ? 'entrenos' : 'cuerpo'}"><span>${I.n}</span><b>${I.f(u)}</b><small class="${g < 0 ? 'dn' : g > 0 ? 'up' : ''}">${g ? df > 0 ? '▴ ' : '▾ ' : ''}${vs}</small>${mini(v.slice(-60), N.b)}</button>`;
}
function tablero() {
  const B = base(); if (B.nn < 20) return ''; const t = today(), m = mon(t), w = Array.from({length: 9}, (_, i) => entrenosDe(add(m, -7 * (8 - i))).length), md = prom(w.slice(-5, -1));
  return `<section class="card kpc"><header><h2>Tu estado</h2><span>frente a tu normal</span></header><div class="kp">${['forma', 'vfc', 'fc', 'h', 'bed', 'es', 'vo'].map(indicador).join('')}<button data-a="ind" data-v="sem" data-t="entrenos"><span>Entrenos/semana</span><b>${num(md)}</b><small class="${md >= 3 ? 'up' : 'dn'}">${md >= 3 ? 'cumples el mínimo de 3' : '▾ el mínimo son 3'}</small><span class="mb0b">${w.map((n, i) => `<i class="${n >= 3 ? 'on' : ''} ${i === 8 ? 'hy' : ''}" style="height:${Math.max(6, Math.min(1, n / 6) * 100)}%"></i>`).join('')}</span></button></div><p class="mut sm">La franja es tu normal: donde has estado 8 de cada 10 días del último año. Toca cualquiera para ver el año entero.</p></section>`;
}
function indSheet(id) {
  if (id === 'sem') { S.et = 'analisis'; closeSheet(); refresh(true); return; }
  const I = IND[id], N = normal(I.k), B = base(), X = B.xs, mes = {}, raw = I.k === 'vo' || I.k === 'F' ? N.v : B.v[I.k]; X.forEach((d, i) => { if (raw[i] != null) (mes[d.slice(0, 7)] = mes[d.slice(0, 7)] || []).push(raw[i]); });
  const M = Object.entries(mes).filter(([, l]) => l.length >= 5 || I.k === 'vo').slice(-13).reverse(), P = I.k === 'bed' ? 60 : undefined;
  sheet(`<h2>${I.n}</h2><div class="k0">${I.f(N.u)}${N.b ? ` <small>tu normal: ${I.f(N.b[0])} a ${I.f(N.b[1])}</small>` : ''}</div>${N.lado ? `<p>Lleva ${plural(N.dias, 'día', 'días')} ${N.lado > 0 ? 'por encima' : 'por debajo'} de tu normal.</p>` : '<p>' + (N.viejo ? `El último dato es de hace ${N.viejo} días.` : 'Dentro de tu normal.') + '</p>'}${graf('ind', {xs: X, s: [{n: I.n, v: N.v, c: 'q-a'}], banda: N.b, fy: I.f, paso: P, h: 180})}<p class="mut sm">${I.x}</p><h3>Mes a mes</h3><table class="tm"><tbody>${M.map(([k, l]) => `<tr><th>${cap(ML[+k.slice(5) - 1])} ${k.slice(0, 4)}</th><td>${I.f(prom(l))}</td></tr>`).join('')}</tbody></table><button class="btn" data-a="close">Cerrar</button>`);
}

/* ---- Forma, fatiga y frescura ---- */
function formaCard() {
  const Q = forma(), B = base(); if (B.A.length < 5) return ''; const n0 = Math.max(0, Q.hoy - (S.fr || 180)), xs = Q.xs.slice(n0), c = x => x.slice(n0).map(v => Math.round(v * 10) / 10), hoy = Q.hoy - n0, P = S.meta.plan, mp = pasada(), i1 = P && Q.ix[P.date], i0 = mp && Q.ix[mp.t.slice(0, 10)], fr = Q.T[Q.hoy], tx = [];
  if (i1 > Q.hoy) tx.push(`Si cumples el plan, llegas a la salida del ${fd(P.date)} con forma ${num(Q.F[i1 - 1], 0)} y frescura ${sgn(Math.round(Q.T[i1]))}${num(Math.abs(Q.T[i1]), 0)}.${i0 > 42 ? ` En ${mp.t.slice(0, 4)} saliste con ${num(Q.F[i0 - 1], 0)} y ${sgn(Math.round(Q.T[i0]))}${num(Math.abs(Q.T[i0]), 0)}.` : ''}`);
  const lim = Q.F.slice(Q.hoy, i1 > Q.hoy ? i1 : undefined).map((f, i) => [Q.G[Q.hoy + i] - f, Q.xs[Q.hoy + i]]).sort((a, b) => b[0] - a[0])[0]; if (lim && lim[0] > 12) tx.push(`El punto de más cansancio cae hacia el ${fd(lim[1])}: esa semana, duerme y come más.`);
  return `<section class="card"><header><h2>Forma, fatiga y frescura</h2><span>${P ? 'con tu plan por delante' : ''}</span></header><div class="facts f3"><div><b>${num(Q.F[Q.hoy], 0)}</b><span>forma</span></div><div><b>${num(Q.G[Q.hoy], 0)}</b><span>fatiga</span></div><div><b>${sgn(Math.round(fr))}${num(Math.abs(fr), 0)}</b><span>frescura, ${fr > 5 ? 'poca carga' : fr > -8 ? 'en equilibrio' : 'mucha carga'}</span></div></div>
  ${leyenda([['q-a', 'Forma'], ['q-b', 'Fatiga'], ...(P ? [['q-a pv', 'Previsto']] : [])])}${graf('forma', {xs, s: [{n: 'Forma', v: c(Q.F), c: 'q-a', d: hoy, area: 1}, {n: 'Fatiga', v: c(Q.G), c: 'q-b', d: hoy}], hoy, min: 0, h: 200, fy: v => num(v, 0), marca: [[hoy, 'hoy'], ...(i1 > Q.hoy ? [[i1 - n0, 'maratón']] : []), ...(mp && i0 >= n0 ? [[i0 - n0, mp.t.slice(0, 4)]] : [])], lab: 'Forma y fatiga, con la previsión del plan'})}
  <p class="mut sm" style="margin-bottom:-6px">Frescura: por encima de cero, piernas descansadas; por debajo, acumulando. No cuenta el sueño ni el estrés.</p>${graf('fres', {xs, s: [{n: 'Frescura', v: c(Q.T), c: 'q-c', d: hoy}], hoy, h: 90, fy: v => num(v, 0), lab: 'Frescura'})}
  ${tx.length ? `<p>${tx.join(' ')}</p>` : ''}<div class="chips">${[[90, '3 meses'], [180, '6 meses'], [400, 'Todo']].map(([v, t]) => `<button class="chip" data-a="fr" data-v="${v}" aria-pressed="${(S.fr || 180) === v}">${t}</button>`).join('')}</div><p class="mut sm">Forma: media de carga de 42 días. Fatiga: de 7. Garmin puntúa poco la fuerza, así que esto habla sobre todo de correr.</p></section>`;
}

/* ---- Este año contra el pasado, con las semanas alineadas por la carrera ---- */
function versusCard() {
  const P = S.meta.plan, mp = pasada(); if (!P?.date || P.date < today() || !mp) return ''; const t = today(), q = diff(P.date, t), d0 = mp.t.slice(0, 10), eq = add(d0, -q), y0 = d0.slice(0, 4), y1 = P.date.slice(0, 4), Q = forma(), m1 = mon(P.date), m0 = mon(d0), N = 16;
  const W = Array.from({length: N}, (_, i) => { const k = N - 1 - i, a = add(m0, -7 * k), b = add(m1, -7 * k); return {k, a: a >= mon(base().xs[0]) ? kmWeek(a) : null, r: kmWeek(b), p: planWeek(b).filter(s => s.k === 'run' && !s.ok && s.date >= t).reduce((x, s) => x + (s.km || 0), 0), b}; }), mx = Math.max(...W.map(w => Math.max(w.a || 0, w.r + w.p)));
  const L = d => Math.max(0, ...acts().filter(a => isRun(a.k) && a.t.slice(0, 10) <= d && a.t.slice(0, 10) > add(d, -28)).map(a => a.d)), V = vos(), vo = d => V[base().ix[d]], s4 = d => [0, 7, 14, 21].reduce((s, i) => s + acts().filter(a => cuenta(a) && a.t.slice(0, 10) <= add(d, -i) && a.t.slice(0, 10) > add(d, -i - 7)).length, 0) / 4;
  const F = [['Km en 28 días', num(kmEn(eq, 28), 0), num(kmEn(t, 28), 0)], ['Tirada más larga', `${num(L(eq))} km`, `${num(L(t))} km`], ['Entrenos por semana', num(s4(eq)), num(s4(t))], ['Forma', num(Q.F[Q.ix[eq]] || 0, 0), num(Q.F[Q.hoy], 0)], ['VO₂ máx', vo(eq) ? num(vo(eq)) : '—', vo(t) ? num(vo(t)) : '—']].filter(() => eq >= base().xs[0]);
  const a = kmEn(eq, 28), b = kmEn(t, 28), dv = vo(eq) && vo(t) ? vo(t) - vo(eq) : null, sum = k => W.reduce((s, w) => s + (k ? w.r + w.p : w.a || 0), 0);
  return `<section class="card"><header><h2>${y1} contra ${y0}</h2><span>a ${q} días</span></header>${q > 21 && a > b * 1.4 && dv != null && Math.abs(dv) < 3 ? `<p><b>El motor está casi igual; lo que falta son kilómetros.</b> A estas alturas de la otra maratón llevabas ${num(a, 0)} km en cuatro semanas y ahora ${num(b, 0)}. El plan los recupera poco a poco: no intentes hacerlo de golpe.</p>` : b >= a ? '<p><b>Vas por delante del año pasado en kilómetros.</b></p>' : ''}
  ${F.length ? `<table class="tm vs"><thead><tr><th></th><th>${y0}</th><th>${y1}</th></tr></thead><tbody>${F.map(([n, x, y]) => `<tr><th>${n}</th><td>${x}</td><td><b>${y}</b></td></tr>`).join('')}</tbody></table>` : ''}
  <div class="yx" style="--n:${N}" role="img" aria-label="Kilómetros por semana en las ${N} semanas antes de la carrera, ${y0} y ${y1}">${W.map(w => `<div title="A ${w.k} semanas. ${y0}: ${w.a == null ? 'sin datos' : num(w.a, 0) + ' km'}. ${y1}: ${num(w.r, 0)} km${w.p ? ` y ${num(w.p, 0)} previstos` : ''}" class="${w.b === mon(t) ? 't0' : ''}"><span><i style="height:${(w.a || 0) / mx * 100}%"></i><u>${w.p ? `<b class="pv" style="height:${w.p / mx * 100}%"></b>` : ''}${w.r ? `<b style="height:${w.r / mx * 100}%"></b>` : ''}</u></span><small>${w.k % 3 === 0 ? w.k || 'día' : ''}</small></div>`).join('')}</div>${leyenda([['y0', y0, 'sq'], ['y1', y1, 'sq'], ['y1 pv', 'tu plan', 'sq']])}
  <p class="mut sm">Kilómetros de cada semana. Abajo, las semanas que faltan. En ${y0} sumaste ${num(sum(0), 0)} km en estas ${N}; con el plan serán ${num(sum(1), 0)}.</p></section>`;
}
/* Dónde se rompió: el corte que mejor separa la carrera en dos ritmos. */
function corte(km) { const v = km.filter(k => k[0] === 1000).map(k => k[1]); let b = null; for (let i = 5; i < v.length - 4; i++) { const x = prom(v.slice(0, i)), y = prom(v.slice(i)), e = v.reduce((s, z, j) => s + (z - (j < i ? x : y)) ** 2, 0); if (!b || e < b.e) b = {i, e, x, y}; } return b && b.y / b.x > 1.05 ? b : null; }
function pasadaCard() {
  const a = pasada(), r = a && rit(a); if (!r) return ''; const c = corte(r.km), v = r.km.filter(k => k[0] === 1000), mx = Math.max(...v.map(k => k[0] / k[1])), mn = Math.min(...v.map(k => k[0] / k[1])), L = {}, y = a.t.slice(0, 4), T = tiradas(a);
  return `<section class="card"><header><h2>Tu maratón de ${y}</h2><span>${fd(a.t.slice(0, 10))}</span></header><div class="facts f3"><div><b>${hms(a.s)}</b><span>en movimiento</span></div><div><b>${pace(a.s / a.d)}</b><span>min por km</span></div><div><b>${a.hr}</b><span>ppm de media</span></div></div>
  <div class="km" style="padding:0;grid-template-columns:repeat(${v.length},minmax(0,1fr))">${v.map((k, i) => `<div title="Km ${i + 1}: ${pace(k[1] / k[0] * 1000)} por km, ${k[2]} ppm"><i class="${c && i >= c.i ? 'ro' : ''}" style="height:${24 + (k[0] / k[1] - mn) / (mx - mn) * 66}px"></i><span>${i === 0 || (i + 1) % 10 === 0 ? i + 1 : ''}</span></div>`).join('')}</div>
  ${c ? `<p><b>Aguantaste hasta el km ${c.i}.</b> Hasta ahí ibas a ${pace(c.x)} por km; desde ahí, a ${pace(c.y)}. ${T.max ? `Tu tirada más larga antes de la carrera fue de ${num(T.max, 0)} km y solo hiciste ${plural(T.n, 'tirada', 'tiradas')} de 20 o más.` : ''} ${S.meta.plan?.top && a.t.slice(0, 10) < S.meta.plan.weeks[0].m ? `Este año el plan llega a ${S.meta.plan.top} km${T.plan > T.n ? ` y tiene ${T.plan} tiradas de 20 o más` : ''}.` : ''}</p>` : '<p><b>Ritmo parejo de principio a fin.</b></p>'}<div><button class="btn" data-a="act" data-v="${a.id}">Ver entera</button></div></section>`;
}
/* El mismo dato en Plan, en corto: dónde se escapó la otra maratón y qué cambia esta vez. */
function escapeCard() {
  const P = S.meta.plan, a = P?.date >= today() && pasada(), r = a && a.d > 41 && rit(a), c = r && corte(r.km); if (!c) return ''; const v = r.km.filter(k => k[0] === 1000).map(k => k[1]), mx = Math.max(...v), mn = Math.min(...v), T = tiradas(a), n = v.length;
  return `<section class="card"><header><h2>La maratón pasada se te escapó en el km ${c.i + 1}</h2></header><div class="km" style="padding:0;grid-template-columns:repeat(${n},minmax(0,1fr))" role="img" aria-label="Ritmo de cada kilómetro: ${pace(c.x)} hasta el ${c.i} y ${pace(c.y)} desde el ${c.i + 1}">${v.map((s, i) => `<div title="Km ${i + 1}: ${pace(s)} por km"><i class="${i >= c.i ? 'ro' : ''}" style="height:${18 + (mx - s) / (mx - mn) * 56}px"></i><span>${!i || (i + 1) % 10 === 0 ? i + 1 : ''}</span></div>`).join('')}</div>
  <p>Hasta el km ${c.i} ibas a <b>${pace(c.x)}</b> por km y desde ahí, a <b>${pace(c.y)}</b>.${T.max ? ` Tu tirada más larga había sido de ${num(T.max, 0)} km${P.top > T.max + .5 && a.t.slice(0, 10) < P.weeks[0].m ? `; esta vez el plan llega a ${P.top}` : ''}.` : ''}</p></section>`;
}
const hms = s => `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(Math.round(s % 60) % 60)}`;
function tiradas(a) { const d = a.t.slice(0, 10), l = acts().filter(x => isRun(x.k) && x.t.slice(0, 10) < d && x.t.slice(0, 10) >= add(d, -112)).map(x => x.d); return {max: Math.max(0, ...l), n: l.filter(x => x >= 19.8).length, plan: (S.meta.plan?.weeks || []).flatMap(w => w.s).filter(s => s.k === 'run' && !s.race && s.km >= 20).length}; }

/* ---- Tiempos que marcan tus carreras (fórmula de Riegel), corregidos con lo que te pasó de verdad en la maratón ---- */
const riegel = (a, km) => a.s * (km / a.d) ** 1.06;
function mejorPrev(km, d, n) { const l = acts().filter(a => isRun(a.k) && a.d >= 4 && a.t.slice(0, 10) < d && a.t.slice(0, 10) >= add(d, -n)).map(a => ({a, v: riegel(a, km)})).sort((x, y) => x.v - y.v); return l[0] || null; }
function tiemposCard() {
  const t = today(), D0 = [[5, '5 km'], [10, '10 km'], [21.1, 'Media'], [42.2, 'Maratón']], b = mejorPrev(42.2, add(t, 1), 100); if (!b) return ''; const mp = pasada(), x = mp && mp.d > 41 ? mejorPrev(42.2, mp.t.slice(0, 10), 100) : null, k = x ? Math.max(1, mp.s * 42.2 / mp.d / x.v) : 1, L = kmEn(t, 28);
  const R = D0.filter(([km]) => km / b.a.d < 5 && km <= Math.max(42.2, b.a.d)).map(([km, n]) => { const s = riegel(b.a, km) * (km > 42 ? k : km > 21 ? Math.sqrt(k) : 1); return [n, s, s / km]; });
  return card('Qué tiempos te salen', 'estimación', `<table class="tm vs"><thead><tr><th></th><th>Tiempo</th><th>Por km</th></tr></thead><tbody>${R.map(([n, s, p]) => `<tr><th>${n}</th><td><b>${s >= 3600 ? hms(Math.round(s / 60) * 60).slice(0, -3) + ' h' : pace(s)}</b></td><td>${pace(p)}</td></tr>`).join('')}</tbody></table><p>Sale de tus ${num(b.a.d)} km a ${pace(b.a.s / b.a.d)} del ${fd(b.a.t.slice(0, 10))}.${k > 1.005 ? ` En ${mp.t.slice(0, 4)} acabaste la maratón un ${num((k - 1) * 100, 0)} % más lento de lo que decía esta cuenta, y ya está corregido.` : ''}</p>${L < 100 ? `<p><b>Es lo que da tu motor, no lo que aguantan hoy tus piernas:</b> con ${num(L, 0)} km en cuatro semanas, la media y la maratón todavía no están ahí. El día de la carrera, manda el ritmo del plan.</p>` : ''}`);
}
function voCard() { const V = vos(), B = base(); if (V.filter((v, i) => v != null && v !== V[i - 1]).length < 5) return ''; const i0 = V.findIndex(v => v != null), v = V.slice(i0), u = v.at(-1), mx = Math.max(...v); return card('VO₂ máx', 'estimado por Garmin', `<div class="k0">${num(u)} <small>tu mejor en este tiempo, ${num(mx)}</small></div>${graf('vo', {xs: B.xs.slice(i0), s: [{n: 'VO₂ máx', v, c: 'q-a'}], h: 120, fy: x => num(x)})}<p class="mut sm">Garmin solo lo recalcula cuando corres un rato seguido. Entre carreras se queda plano.</p>`); }

/* ---- Fuerza: series por músculo, semana a semana ---- */
function calorCard() {
  const m = mon(today()), W = Array.from({length: 12}, (_, i) => add(m, -7 * (11 - i))), X = W.map(w => series(7, add(w, 6)).o), F = Object.keys(MUS).map(k => ({k, v: X.map(o => o[k]?.n || 0)})).filter(f => f.v.some(Boolean)); if (!F.length) return '';
  return card('Músculo a músculo', 'series por semana', `<div class="cl" role="img" aria-label="Series por músculo en las últimas 12 semanas">${F.map(f => `<span>${MUS[f.k]}</span>${f.v.map((n, i) => `<i class="m${nivel(n, 7)}" title="${MUS[f.k]}, semana del ${fd(W[i])}: ${nser(n)}">${n ? num(n, 0) : ''}</i>`).join('')}`).join('')}<span></span>${W.map((w, i) => `<small>${i % 4 === 0 || i === 11 ? fd(w) : ''}</small>`).join('')}</div><div class="row lgd"><span><i class="m1"></i>menos de 4</span><span><i class="m2"></i>4 a 9</span><span><i class="m3"></i>10 o más</span></div><p class="mut sm">Para crecer suele hacer falta llegar a unas 10 series por semana y músculo, y repetirlo varias semanas.</p>`);
}
