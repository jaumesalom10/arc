'use strict';
/* ---------- Cada carrera por dentro: parciales, curva de pulso, deriva y tu ritmo a pulso fijo ----------
   Los datos llegan resumidos en meta/ritmo (función arc-carrera): km = [metros, segundos, ppm, desnivel], g = 90 puntos de [ppm, s por km, altura]. */
const rit = a => S.meta.ritmo?.r?.[a?.gid || a?.id] || null;
const mediana = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2 : 0; };
// Ritmo seguido: la deriva solo dice algo si no hubo series ni ratos andando.
function seguido(r) { const l = r.g ? r.g.slice(4).map(x => x[1]).filter(Boolean) : r.km.filter(k => k[0] === 1000).map(k => k[1]), m = mediana(l); return l.length > 2 && l.filter(x => Math.abs(x / m - 1) <= .12).length / l.length >= .75; }
function juicio(r) {
  const F = r.km.map((k, i) => ({i, p: k[1] / k[0] * 1000, m: k[0]})).filter(k => k.m === 1000), tx = [];
  if (r.dv && seguido(r)) { const v = r.dv.v, n = `Deriva del pulso: ${num(v)} %`; tx.push(v < -2 ? '<b>Acabaste mejor de lo que empezaste.</b> Fuiste más rápido sin que el pulso subiera en proporción.' : r.d > 21000 ? `<b>${n}.</b>` : v > 8 ? `<b>${n}, alta.</b> Ibas por encima de lo que aguantas: la próxima, sal más lento.` : v >= 5 ? `<b>${n}, algo alta para un rodaje.</b> Empieza un poco más lento.` : `<b>${n}, baja.</b> Es un ritmo que controlas.`); }
  else if (r.s >= 1500 && !seguido(r)) tx.push('Con cambios de ritmo o ratos andando, la deriva del pulso no se puede medir bien.');
  if (F.length > 2) { const a = F.reduce((x, k) => k.p < x.p ? k : x), b = F.reduce((x, k) => k.p > x.p ? k : x); if (b.p - a.p >= 8) tx.push(`Tu km más rápido fue el ${a.i + 1} (${pace(a.p)}) y el más lento, el ${b.i + 1} (${pace(b.p)}).`); }
  return tx.join(' ');
}
function analisis(a) {
  const r = rit(a); if (!r) return '';
  const T = r.km.reduce((s, k) => s + k[0], 0), v = r.km.map(k => k[0] / k[1]), mx = Math.max(...v), mn = Math.min(...v), paso = r.km.length > 24 ? 5 : r.km.length > 12 ? 2 : 1, z = S.meta.ritmo?.z?.f, g = r.g?.filter(x => x[0]);
  let cur = '';
  if (g?.length > 20) {
    const H = g.map(x => x[0]), lo = Math.floor(Math.max(Math.min(...H.slice(3)) - 6, mediana(H) - 40) / 10) * 10, hi = Math.ceil((Math.max(...H) + 4) / 10) * 10, X = i => i / (g.length - 1) * 600, Y = h => 120 - (Math.max(lo, h) - lo) / (hi - lo) * 120, A = g.map(x => x[2]).filter(x => x != null), a0 = Math.min(...A), a1 = Math.max(...A), li = (z || []).map((n, i) => [i + 1, n]).filter(([, n]) => n > lo + 3 && n < hi - 1).filter(([, n], i, l) => !i || (n - l[i - 1][1]) / (hi - lo) > .13);
    cur = `<div class="cv"><svg viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label="Pulso a lo largo de la carrera, entre ${Math.min(...H)} y ${Math.max(...H)} ppm">${a1 - a0 >= 15 ? `<path class="al" d="M0 120${g.map((x, i) => `L${X(i).toFixed(1)} ${(120 - ((x[2] ?? a0) - a0) / (a1 - a0) * 42).toFixed(1)}`).join('')}L600 120Z"/>` : ''}${li.map(([, n]) => `<path class="gz" d="M0 ${Y(n).toFixed(1)}H600"/>`).join('')}<path class="pu" d="${g.map((x, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x[0]).toFixed(1)).join('')}"/></svg>${li.map(([i, n]) => `<small style="top:${Y(n) / 1.2}%">Z${i}, ${n}</small>`).join('')}</div>`;
  }
  return `<div class="an">${cur ? '<p class="mut sm"><i class="pt" style="--c:var(--acct)"></i>Pulso, y dónde empieza cada zona</p>' + cur : ''}<p class="mut sm"><i class="pt c-run"></i>Ritmo de cada kilómetro. Más alta, más rápida</p><div class="km" style="grid-template-columns:${r.km.map(k => (k[0] / T * 100).toFixed(2) + 'fr').join(' ')}">${r.km.map((k, i) => { const p = k[1] / k[0] * 1000; return `<div title="Km ${i + 1}: ${pace(p)} por km${k[2] ? `, ${k[2]} ppm` : ''}"><em>${paso === 1 && k[0] > 350 ? pace(p) : ''}</em><i style="height:${mx === mn ? 60 : 26 + (k[0] / k[1] - mn) / (mx - mn) * 48}px" class="${k[0] / k[1] === mx ? 'mx' : ''}"></i><span>${k[0] === 1000 && (i + 1) % paso === 0 || i === 0 ? i + 1 : ''}</span></div>`; }).join('')}</div>${juicio(r) ? `<p>${juicio(r)}</p>` : ''}${r.dv && seguido(r) ? '<p class="mut sm">La deriva es la velocidad por latido que pierdes de la primera a la segunda mitad, sin contar los 10 primeros minutos.</p>' : ''}</div>`;
}
/* Tu ritmo a 150 pulsaciones: la mediana de los km llanos entre 138 y 168 ppm, llevados a 150. Si baja, estás más en forma. */
const PR = 150;
function aPulso() {
  return acts().filter(a => isRun(a.k)).map(a => { const r = rit(a); if (!r) return null; const l = r.km.slice(1).filter(k => k[0] === 1000 && k[2] >= 138 && k[2] <= 168 && Math.abs(k[3] || 0) <= 12).map(k => k[1] * k[2] / PR); return l.length >= 2 ? {t: a.t.slice(0, 10), id: a.id, v: mediana(l)} : null; }).filter(Boolean).reverse();
}
function aPulsoCard() {
  const L = aPulso().slice(-16); if (L.length < 3) return ''; const V = L.map(x => x.v), lo = Math.min(...V) - 8, hi = Math.max(...V) + 8, d0 = L[0].t, d1 = L.at(-1).t, X = t => diff(t, d0) / Math.max(1, diff(d1, d0)) * 600, Y = v => (v - lo) / (hi - lo) * 130 + 5, u = L.at(-1), b = L.reduce((a, x) => x.v < a.v ? x : a), df = u.v - b.v;
  return card(`Tu ritmo a ${PR} pulsaciones`, `${L.length} carreras`, `<div class="k0">${pace(u.v)} <small>por km, el ${fd(u.t)}</small></div><div class="cv ap"><svg viewBox="0 0 600 140" preserveAspectRatio="none" role="img" aria-label="Ritmo a ${PR} pulsaciones en tus últimas carreras"><path class="ru" d="${L.map((x, i) => (i ? 'L' : 'M') + X(x.t).toFixed(1) + ' ' + Y(x.v).toFixed(1)).join('')}"/></svg>${L.map(x => `<button data-a="act" data-v="${x.id}" class="${x === b ? 'mx' : ''}" style="left:${X(x.t) / 6}%;top:${Y(x.v) / 1.4}%" aria-label="${fd(x.t)}: ${pace(x.v)}" title="${fd(x.t)}: ${pace(x.v)}"></button>`).join('')}</div><div class="row sp mut sm"><span>${fd(d0)}</span><span>${fd(d1)}</span></div><p>${df < 6 ? 'Estás en tu mejor momento de estos meses.' : `Tu mejor fue ${pace(b.v)}, el ${fd(b.t)}. El ${fd(u.t)}, con el mismo esfuerzo, ibas ${df >= 60 ? pace(df) + ' minutos' : Math.round(df) + ' segundos'} por km más lento.`}</p><p class="mut sm">Cuanto más arriba, más en forma: corres más rápido con el mismo pulso. El calor, dormir mal o el cansancio también lo mueven, así que mira la tendencia y no un día.</p>`);
}
// Pide las carreras nuevas al servidor solo si falta alguna por leer.
const faltanKms = () => { const R = S.meta.ritmo, G = (S.meta.garmin?.acts || []).filter(a => isRun(a.k) && a.d >= 1).slice(0, 40); return G.some(a => !R?.r?.[a.id] && (R?.x?.[a.id] || 0) < 3) || G.length > 0 && Date.now() - (R?.zAt || 0) > 6048e5; };
