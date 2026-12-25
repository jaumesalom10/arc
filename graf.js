'use strict';
/* ---------- Gráficas: líneas con franja, nubes de puntos y barras por tramo ----------
   Todo es SVG con etiquetas en HTML, para que el texto no se deforme al cambiar de ancho. Al pasar el dedo o el ratón se lee el valor. */
const GF = {}, tope = (v, a, b) => Math.max(a, Math.min(b, v));
function escala(lo, hi, paso, n = 4) {
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  if (!paso) { const r = (hi - lo) / n, e = 10 ** Math.floor(Math.log10(r)); paso = [1, 2, 5, 10].map(k => k * e).find(k => k >= r); }
  const a = Math.floor(lo / paso + 1e-9) * paso, b = Math.ceil(hi / paso - 1e-9) * paso, t = []; for (let v = a; v <= b + paso / 1e3; v += paso) t.push(Math.round(v * 1e6) / 1e6);
  return {lo: a, hi: b, t};
}
// Trazo que salta los huecos sin dato, en vez de unirlos con una recta.
const trazo = (v, X, Y) => { let o = '', on = false; v.forEach((y, i) => { if (y == null) { on = false; return; } o += (on ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y).toFixed(1); on = true; }); return o; };
function meses(xs) {
  const l = []; xs.forEach((d, i) => { if (!i || d.slice(0, 7) !== xs[i - 1].slice(0, 7)) l.push([i, d]); }); if (l.length > 1 && l[1][0] < xs.length * .06) l.shift();
  const k = Math.ceil(l.length / 6); return l.filter((_, i) => i % k === 0).filter(([i]) => i < xs.length * .95).map(([i, d]) => [i / (xs.length - 1) * 100, d.slice(5, 7) === '01' ? d.slice(0, 4) : ML[+d.slice(5, 7) - 1].slice(0, 3)]);
}
/** Líneas en el tiempo. s: [{n, v, c, d}] con c = clase de color y d = índice desde el que es previsión. banda: [abajo, arriba]. */
function graf(id, {xs, s, banda, fy = v => num(v), h = 170, paso, min, max, hoy, marca, inv, lab}) {
  const V = s.flatMap(x => x.v).filter(v => v != null); if (V.length < 2) return '';
  const E = escala(min ?? Math.min(...V, ...(banda || [])), max ?? Math.max(...V, ...(banda || [])), paso), n = xs.length, X = i => i / (n - 1) * 1000, Y = v => { const f = (v - E.lo) / (E.hi - E.lo); return (inv ? f : 1 - f) * h; };
  GF[id] = {xs, s, fy};
  const L = s.map(x => { const k = x.d ?? n, a = x.v.map((v, i) => i <= k ? v : null), b = x.v.map((v, i) => i >= k ? v : null); return `${x.area ? `<path class="ga ${x.c}" d="${trazo(a, X, Y)}L${X(Math.min(k, n - 1)).toFixed(1)} ${Y(E.lo)}L0 ${Y(E.lo)}Z"/>` : ''}<path class="gl0 ${x.c}" d="${trazo(a, X, Y)}"/>${k < n - 1 ? `<path class="gl0 pv ${x.c}" d="${trazo(b, X, Y)}"/>` : ''}`; }).join('');
  return `<div class="gf" data-g="${id}" tabindex="0" role="img" aria-label="${esc(lab || s.map(x => x.n).join(' y '))}" style="--h:${h}px"><div class="gp"><svg viewBox="0 0 1000 ${h}" preserveAspectRatio="none" aria-hidden="true">${banda ? `<rect class="gb0" x="0" width="1000" y="${Math.min(Y(banda[0]), Y(banda[1])).toFixed(1)}" height="${Math.abs(Y(banda[0]) - Y(banda[1])).toFixed(1)}"/>` : ''}${E.t.map(v => `<path class="${v === 0 && E.lo < 0 ? 'g00' : 'gr'}" d="M0 ${Y(v).toFixed(1)}H1000"/>`).join('')}${hoy != null ? `<path class="gh" d="M${X(hoy).toFixed(1)} 0V${h}"/>` : ''}${L}</svg>${marca ? marca.map(([i, t]) => `<span class="gm ${i > n * .75 ? 'iz' : ''}" style="left:${X(i) / 10}%"><b>${t}</b></span>`).join('') : ''}<i class="gc" hidden></i><output class="gt" hidden></output></div><div class="gy" aria-hidden="true">${E.t.map(v => `<small style="top:${Y(v) / h * 100}%">${String(fy(v)).replace(/^-/, '−')}</small>`).join('')}</div><div class="gx" aria-hidden="true">${meses(xs).map(([p, t]) => `<small style="left:${p}%">${t}</small>`).join('')}</div></div>`;
}
const leyenda = l => `<div class="row lgd">${l.map(([c, t, k]) => `<span><i class="${k || 'ln0'} ${c}"></i>${t}</span>`).join('')}</div>`;
function leeGraf(el, cx, di) {
  const g = GF[el.dataset.g]; if (!g) return; const p = $('.gp', el), r = p.getBoundingClientRect(), n = g.xs.length; g.i = tope(di ? (g.i ?? n - 1) + di : Math.round((cx - r.left) / r.width * (n - 1)), 0, n - 1);
  const o = $('.gt', el), c = $('.gc', el), x = g.i / (n - 1) * 100, l = g.s.filter(s => s.v[g.i] != null); document.querySelectorAll('.gt:not([hidden]),.gc:not([hidden])').forEach(e => { if (e !== o && e !== c) e.hidden = true; }); if (!l.length) { o.hidden = c.hidden = true; return; }
  o.innerHTML = `<b>${fd(g.xs[g.i])} ${g.xs[g.i].slice(0, 4)}</b>${l.map(s => `<span><i class="${s.c}"></i>${s.n}<strong>${String((s.fy || g.fy)(s.v[g.i])).replace(/^-/, '−')}</strong></span>`).join('')}${g.s.some(s => s.d != null && g.i > s.d) ? '<small>previsto</small>' : ''}`;
  c.hidden = o.hidden = false; c.style.left = x + '%'; o.style.left = x + '%'; o.style.transform = `translateX(${x > 60 ? 'calc(-100% - 10px)' : '10px'})`;
}
const callaGraf = () => document.querySelectorAll('.gt:not([hidden]),.gc:not([hidden])').forEach(e => { e.hidden = true; });
for (const t of ['pointermove', 'pointerdown']) document.addEventListener(t, e => { const el = e.target.closest?.('.gf'); if (el) leeGraf(el, e.clientX); else callaGraf(); }, {passive: true});
document.addEventListener('keydown', e => { const el = e.target.closest?.('.gf'); if (el && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); leeGraf(el, 0, e.key === 'ArrowLeft' ? -1 : 1); } });

/** Línea mínima para los indicadores, con su franja normal y el punto de hoy. */
function mini(v, banda) {
  const l = v.map((y, i) => [i, y]).filter(x => x[1] != null); if (l.length < 3) return ''; const Y0 = [...l.map(x => x[1]), ...(banda || [])], lo = Math.min(...Y0), hi = Math.max(...Y0), n = v.length - 1, X = i => i / n * 100, Y = y => hi === lo ? 15 : 28 - (y - lo) / (hi - lo) * 26, u = l.at(-1);
  return `<span class="mi"><svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">${banda ? `<rect class="gb0" x="0" width="100" y="${Y(banda[1])}" height="${Y(banda[0]) - Y(banda[1])}"/>` : ''}<path d="${l.map(([i, y], k) => (k ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y).toFixed(1)).join('')}"/></svg><i style="left:${X(u[0])}%;top:${Y(u[1]) / .3}%"></i></span>`;
}
/** Nube de puntos con su recta. */
function nube(P, vx, vy, rec) {
  const E = escala(Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0])), vx.paso), F = escala(Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[1])), vy.paso), X = x => (x - E.lo) / (E.hi - E.lo) * 600, Y = y => 320 - (y - F.lo) / (F.hi - F.lo) * 320, sx = Math.ceil(E.t.length / 5), sy = Math.ceil(F.t.length / 6);
  const y0 = rec && [E.lo, E.hi].map(x => rec.a + rec.b * x), cl = rec ? `<path class="rt0" d="M0 ${Y(y0[0]).toFixed(1)}L600 ${Y(y0[1]).toFixed(1)}"/>` : '';
  return `<div class="nb0"><div class="gp"><svg viewBox="0 0 600 320" role="img" aria-label="${esc(`${P.length} días: ${vx.n} y ${vy.n}`)}"><defs><clipPath id="nbc"><rect width="600" height="320"/></clipPath></defs>${F.t.filter((_, i) => i % sy === 0).map(v => `<path class="gr" d="M0 ${Y(v).toFixed(1)}H600"/>`).join('')}<g>${P.map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="5"><title>${p[2] ? fd(p[2]) + ': ' : ''}${vx.f(p[0])}, ${vy.f(p[1])}</title></circle>`).join('')}</g><g clip-path="url(#nbc)">${cl}</g></svg></div><div class="gy" aria-hidden="true">${F.t.filter((_, i) => i % sy === 0).map(v => `<small style="top:${Y(v) / 3.2}%">${vy.f(v)}</small>`).join('')}</div><div class="gx" aria-hidden="true">${E.t.filter((_, i) => i % sx === 0).map(v => `<small style="left:${X(v) / 6}%">${vx.f(v)}</small>`).join('')}</div></div>`;
}
/** Barras por tramo. Con pct, desde cero; si no, diferencia con lo habitual, hacia arriba o hacia abajo. */
function tramosG(B, pct, f) {
  const m = Math.max(...B.map(b => Math.abs(b.v)), 1e-9); const neg = !pct && B.some(b => b.v < 0), pos = pct || B.some(b => b.v > 0);
  return `<div class="bn ${pct ? '' : 'df'}" style="--n:${B.length}">${B.map(b => { const h = Math.abs(b.v) / m * (neg && pos ? 40 : 84); return `<div title="${esc(b.t)}: ${b.n} días"><span>${pos ? `<u class="ar">${b.v >= 0 ? `<em>${f(b.v)}</em><i style="height:${h}px"></i>` : ''}</u>` : ''}${neg ? `<u class="ab">${b.v < 0 ? `<i style="height:${h}px"></i><em>${f(b.v)}</em>` : ''}</u>` : ''}</span><b>${b.t}</b><small>${b.n} días</small></div>`; }).join('')}</div>`;
}
