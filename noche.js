'use strict';
/* ---------- Constantes de la noche frente a tu normal y cafeína al acostarte (página Cuerpo). Y hora de despertar (Cuerpo y Objetivos) ---------- */

/* La noche suelta contra 8 de cada 10 noches del último año, sin contar el último mes. «Tu estado», en Entrenos, mira la media de 7. */
const CONST = [['vfc', 'Variabilidad', v => `${num(v, 0)} ms`, 1], ['fc', 'Pulso en reposo', v => `${num(v, 0)} ppm`, -1], ['h', 'Sueño', hm, 1], ['n', 'Nota del sueño', v => num(v, 0), 1], ['bb', 'Body Battery máximo', v => num(v, 0), 1]];
const conVal = (k, d) => k === 'bb' ? move(d).bb ?? null : noc(k, d);
function conRango(k, d) { const l = Array.from({length: 365}, (_, i) => conVal(k, add(d, -28 - i))).filter(v => v != null); return l.length < 20 ? null : {a: cuantil(l, .1), b: cuantil(l, .9), lo: Math.min(...l), hi: Math.max(...l)}; }
const conLado = (v, R) => v == null || !R ? 0 : v < R.a ? -1 : v > R.b ? 1 : 0;
function restCard() {
  const t = today(), w = S.meta.garmin || S.meta.intervals; if (!w) return window.ARC_WEB ? card('Descanso', 'sin conectar', '<p class="mut">Conecta Zepp o Garmin y el sueño, la variabilidad y el pulso en reposo se rellenarán solos.</p><button class="btn" data-a="tab" data-v="conectores">Conectar</button>') : '';
  const c = cday(), d = c < t ? c : [t, add(t, -1)].find(x => rest(x).h || rest(x).vfc) || t, L = CONST.map(([k, n, f, b]) => { const R = conRango(k, d), v = conVal(k, d); return {k, n, f, R, v, s: conLado(v, R), b, w: Array.from({length: 13}, (_, i) => conVal(k, add(d, -i - 1))).filter(x => x != null)}; }).filter(x => x.v != null), src = rest(d).src;
  const sub = [d === t ? 'esta noche' : `noche del ${fd(add(d, -1))} al ${fd(d)}`, src].filter(Boolean).join(', ');
  if (!L.some(x => ['h', 'vfc'].includes(x.k))) return card('Descanso', '', '<p class="mut">Todavía no hay datos de esta noche. Abre la app de tu reloj para que se sincronice.</p>');
  const con = L.filter(x => x.R), mal = con.filter(x => x.s * x.b < 0).length, V = conRango('vfc', d), P = conRango('fc', d); let r = 0; if (V && P) for (let i = 0; i < 60 && conLado(conVal('vfc', add(d, -i)), V) < 0 && conLado(conVal('fc', add(d, -i)), P) > 0; i++) r++;
  const tit = !con.length ? '' : !mal ? 'Todo en lo tuyo o mejor.' : mal === con.length ? 'Todo, peor de lo tuyo.' : `${mal} de ${con.length}, peor de lo tuyo.`;
  return card('Descanso', sub, `${tit ? `<div class="k0">${tit}</div>` : ''}${r >= 3 ? `<p>La variabilidad y el pulso llevan ${r}${r === 60 ? ' o más' : ''} noches seguidas fuera de tu normal.</p>` : ''}<div class="cons">${L.map(({n, f, R, v, s, b, w}) => { const g = s * b, lo = R && Math.min(R.lo, v, ...w), hi = R && Math.max(R.hi, v, ...w), X = z => (2 + (z - lo) / (hi - lo || 1) * 96).toFixed(1);
    return `<div><p><span>${n}</span><b>${f(v)}</b></p>${R ? `<svg aria-hidden="true"><line x1="1%" x2="99%" y1="13" y2="13"/><rect x="${X(R.a)}%" width="${(X(R.b) - X(R.a)).toFixed(1)}%" y="8" height="10" rx="5"/>${w.map(z => `<circle class="an" cx="${X(z)}%" cy="13" r="2.5"/>`).join('')}<circle class="${g < 0 ? 'mal' : g > 0 ? 'bien' : 'hoy'}" cx="${X(v)}%" cy="13" r="7"/></svg><small><span class="${g < 0 ? 'dn' : g > 0 ? 'up' : ''}">${s ? s < 0 ? '▾ Por debajo de lo tuyo' : '▴ Por encima de lo tuyo' : '✓ En lo tuyo'}</span>, ${f(R.a)} a ${f(R.b)}</small>` : ''}</div>`; }).join('')}</div>${con.length ? '<p class="mut sm">La franja es tu normal: 8 de cada 10 noches del último año. Los puntos pequeños son las 13 noches anteriores.</p>' : ''}`);
}

/* ---- Cafeína: cuánta queda al acostarte. Es una estimación: vida media de 3 a 7 h en adultos (PMC5445139) y la línea usa 5 ---- */
const CAFV = [3, 5, 7];
// Parte de la dosis que queda a las h horas de tomarla; se absorbe casi toda en la primera hora.
const cafQueda = (h, v = 5) => { if (h <= 0) return 0; const e = Math.LN2 / v, a = 4.5; return a / (a - e) * (Math.exp(-e * h) - Math.exp(-a * h)); };
// Hasta las 6 de la mañana sigue siendo la noche de ayer. Los minutos pasan de 1440 después de medianoche.
const cafDia = () => { const c = cday(); return c === today() && NOW().getHours() < 6 ? add(c, -1) : c; };
const cafMin = t => { const m = mins(t); return m < 360 ? m + 1440 : m; };
const cafAhora = () => { const n = NOW(); return pad(n.getHours()) + ':' + pad(n.getMinutes()); };
const cafCama = d => { const r = move(add(d, 1)).bed; if (r) return {m: noche(r), real: true}; const l = base().v.bed.slice(-28).filter(x => x != null); return l.length >= 5 ? {m: cuantil(l, .5)} : {m: 1440, sup: true}; };
const cafItem = () => (bd('cuerpo', 'supl').items || []).find(x => /caf[eé]/i.test(x.t));
function cafCard() {
  const d = cafDia(), T = (day(d).caf || []).map(cafMin).sort((a, b) => a - b), it = cafItem(); if (!it && !T.length) return '';
  const hoy = cday() === today(), mg = +set().caf || 0, C = cafCama(d), marcada = bd('cuerpo', 'supl').on?.[d]?.[it?.id], ya = cafMin(cafAhora()), idea = !T.length && hoy && !marcada && ya < C.m, L = T.length ? T : idea ? [ya] : [], suma = (m, v) => L.reduce((s, x) => s + cafQueda((m - x) / 60, v), 0), txt = f => mg ? `${num(Math.round(f * mg / 5) * 5, 0)} mg` : `${num(f * 100, 0)} %`, [a, q, b] = CAFV.map(v => suma(C.m, v));
  let g = '';
  if (L.length) {
    const x0 = Math.min(480, L[0] - 60), x1 = Math.max(C.m + 90, L.at(-1) + 180), X = m => (m - x0) / (x1 - x0) * 100, N = Array.from({length: 121}, (_, i) => x0 + (x1 - x0) * i / 120), mx = Math.max(...N.map(m => suma(m, 7)), .1), Y = v => 100 - v / mx * 92, ln = v => N.map((m, i) => `${i ? 'L' : 'M'}${X(m).toFixed(1)} ${Y(suma(m, v)).toFixed(1)}`).join(''), E = []; for (let m = Math.ceil(x0 / 240) * 240; m < x1; m += 240) if (X(m) > 5 && X(m) < 95) E.push(m);
    g = `<div class="cafg ${idea ? 'idea0' : ''}"><small class="ca" style="left:${tope(X(C.m), 14, 86)}%">${C.real ? 'Te acostaste' : 'Te acuestas'}</small><div><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Cafeína en el cuerpo durante el día. Al acostarte, ${txt(q)}"><path class="bd" d="${ln(7)}${N.map(m => `L${X(m).toFixed(1)} ${Y(suma(m, 3)).toFixed(1)}`).reverse().join('')}Z"/><path class="ln" d="${ln(5)}"/><path class="no" d="M${X(C.m).toFixed(1)} 0V100"/></svg><i style="left:${X(C.m)}%;top:${Y(q)}%"></i></div><div class="ej">${E.map(m => `<small style="left:${X(m)}%">${hhmm(m)}</small>`).join('')}</div></div>`;
  }
  const tarde = T.length && C.m - T.at(-1) < 360, cama = `${C.real ? 'Te acostaste a las' : C.sup ? 'Cuento con que te acuestas a las' : 'Sueles acostarte a las'} ${hhmm(C.m)}${C.real || C.sup ? '' : ', tu hora central de los últimos 28 días'}.`;
  return card('Cafeína al acostarte', 'estimación', `${L.length ? `<div class="k0">${idea ? `Si la tomas ahora, te ${mg ? 'quedarán' : 'quedará un'} ${txt(q)}` : `Te ${C.real ? mg ? 'quedaban' : 'quedaba un' : mg ? 'quedarán' : 'quedará un'} ${txt(q)}`} <small>${mg ? '' : 'de la dosis '}al acostarte. Entre ${txt(a)} y ${txt(b)}, según la persona</small></div>${g}` : ''}
  ${marcada && !T.length ? '<p><b>La has marcado en tus suplementos.</b> ¿A qué hora la tomaste?</p>' : !L.length ? '<p class="mut">Sin apuntar.</p>' : ''}${T.length ? `<div class="chips">${T.map((m, i) => `<button class="chip" data-a="cafx" data-v="${d}|${i}" aria-label="Quitar la de las ${hhmm(m)}">${hhmm(m)} ×</button>`).join('')}</div>` : ''}
  <div class="cafi"><label>Hora<input type="time" id="caf-h" data-k value="${esc(S.draft['caf-h'] || cafAhora())}"></label><button class="btn p" data-a="cafy" data-v="${d}">${T.length ? 'Apuntar otra' : 'Apuntar'}</button><label>Mg por dosis<input id="caf-mg" inputmode="numeric" data-c="cafmg" value="${mg || ''}" placeholder="sin poner"></label></div>
  <p class="mut sm">${cama} ${tarde ? 'La última fue a menos de 6 horas de acostarte. ' : ''}En un estudio, 400 mg tomados 6 horas antes aún empeoraban el sueño (<a href="https://doi.org/10.5664/jcsm.3170" target="_blank" rel="noopener">Drake, 2013</a>).</p>`);
}
// La misma hora puede repetirse: dos cápsulas son dos dosis.
const NOCACT = {
  cafy: d => { const h = document.getElementById('caf-h')?.value; if (!/^\d\d:\d\d$/.test(h || '')) return toast('Pon la hora.'); delete S.draft['caf-h']; const l = day(d).caf || [], i = cafItem(); save('days/' + d, {caf: [...l, h]}); if (i && !bd('cuerpo', 'supl').on?.[d]?.[i.id]) save('bd/cuerpo-supl', {on: {[d]: {[i.id]: true}}}); refresh(true); toast('Cafeína apuntada a las ' + h); },
  cafx: v => { const [d, i] = v.split('|'), l = [...(day(d).caf || [])].sort((a, b) => cafMin(a) - cafMin(b)); l.splice(+i, 1); save('days/' + d, {caf: l}); refresh(true); }
};
const NOCCH = {cafmg: e => { const n = parseInt(e.value.replace(/\D/g, ''), 10) || 0; save('meta/settings', {caf: n > 0 && n <= 1000 ? n : null}); if (n > 1000) toast('Pon los mg de una dosis, hasta 1000.'); }};

/* ---- Despertar a su hora. El objetivo lleva la franja en desp = ['08:00', '09:00'], incluidas las dos; la hora la pone el Garmin.
   days.<d>.desp = true o false es la corrección a mano y manda sobre el reloj ---- */
const despMeta = () => goals().find(g => g.desp && !g.done);
function despDe(g, d) {
  const up = move(d).up || null, x = day(d).desp, au = up ? up < g.desp[0] ? 'antes' : up > g.desp[1] ? 'tarde' : 'si' : '';
  return {up, au, man: x != null, r: x === true ? 'si' : x === false ? au === 'si' || !au ? 'no' : au : au};
}
const despN = (g, Y) => { let n = 0; for (let d = Y + '-01-01'; d <= Y + '-12-31' && d <= today(); d = add(d, 1)) if (despDe(g, d).r === 'si') n++; return n; };
const DESPN = {si: 'en tu franja', antes: 'antes de tu franja', tarde: 'después de tu franja', no: 'no cuenta', '': 'sin dato'};
const despTxt = (x, d) => `${cap(DL[dow(d)])} ${fd(d)}: ${[x.up && `despierto a las ${x.up}`, DESPN[x.r]].filter(Boolean).join(', ')}${x.man ? ' (puesto a mano)' : ''}`;
/** Cuántos días del año, los siete días de la semana m para corregirlos con un toque y el año entero, mes a mes. */
function despBox(g, m, Y) {
  if (!g.desp) return ''; const t = today(), W = [0, 1, 2, 3, 4, 5, 6].map(i => add(m, i)), [a, b] = g.desp.map(x => x.replace(/^0/, '')); let n = 0, con = 0;
  const M = ML.map((ml, i) => { const k = `${Y}-${pad(i + 1)}`, N = new Date(Y, i + 1, 0).getDate(), l = Array.from({length: N}, (_, j) => { const d = `${k}-${pad(j + 1)}`; return {d, x: d > t ? null : despDe(g, d)}; }), si = l.filter(z => z.x?.r === 'si').length, v = l.filter(z => z.x?.r).length; n += si; con += v; return {ml, k, l, si, v}; });
  const k = t.slice(0, 7), e = M.find(x => x.k === k), H = e ? e.l.filter(z => z.x?.up).map(z => mins(z.x.up)) : [];
  return `<div class="dsp"><div class="k0">${n} <small>${n === 1 ? 'día' : 'días'} de ${Y} despierto entre las ${a} y las ${b}${con ? `, de ${con} con dato` : ''}</small></div>
  ${e?.v ? `<p class="sm">En ${e.ml}, ${e.si} de ${e.v}.${H.length >= 5 ? ` Tu hora central es las ${hhmm(cuantil(H, .5))}.` : ''}</p>` : ''}${g.ref ? `<p class="mut sm">${esc(g.ref)}</p>` : ''}
  <div class="dsw">${W.map((d, i) => { const x = d > t ? {r: ''} : despDe(g, d); return `<button class="${x.r} ${d === t ? 't' : ''}" ${d > t ? 'disabled' : `data-a="desp" data-v="${d}"`} aria-pressed="${x.r === 'si'}" aria-label="${esc(d > t ? `${DL[i]} ${fd(d)}, por venir` : despTxt(x, d))}"><span>${DS[i][0]}</span><i></i><small>${x.up ? x.up.replace(/^0/, '') : '–'}${x.man ? '*' : ''}</small></button>`; }).join('')}</div>
  <p class="mut sm">Se marca solo con la hora del Garmin. Si se equivoca, toca el día y lo cambias${W.some(d => day(d).desp != null) ? '; con * los que has puesto tú' : ''}.</p>
  <div class="dsy" role="img" aria-label="${n} días conseguidos en ${Y}">${M.map(x => `<div><span>${x.ml.slice(0, 3)}</span>${x.l.map(({d, x: z}) => `<i class="${z?.r || ''} ${d === t ? 't' : ''}" ${z ? `data-a="info" title="${esc(despTxt(z, d))}"` : ''}></i>`).join('')}<b>${x.v ? x.si : ''}</b></div>`).join('')}</div>
  <div class="dsl"><span><i class="si"></i>en tu franja</span><span><i class="antes"></i>antes</span><span><i class="tarde"></i>después</span></div></div>`;
}
const despCard = () => { const g = despMeta(), c = cday(); return g ? card('Despertar', despDe(g, c).up ? `${c === today() ? 'hoy' : 'ese día'} a las ${despDe(g, c).up.replace(/^0/, '')}` : '', despBox(g, mon(c), yearNow())) : ''; };
// Un toque le da la vuelta; otro vuelve a lo que diga el reloj.
NOCACT.desp = d => { const g = despMeta(); if (!g) return; const x = despDe(g, d); save('days/' + d, {desp: x.man ? null : x.r !== 'si'}); refresh(true); toast(despTxt(despDe(g, d), d)); };
