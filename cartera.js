'use strict';
/* ---------- La cartera por dentro, el reparto que eliges y la comparación con los índices ---------- */
/* Pesos en % de cada fondo a 30 de noviembre de 2026, de las fichas de Vanguard. Las empresas pequeñas del S&P 500 son de diciembre.
   Del fondo mundial solo se publican las diez primeras: el resto se calcula con lo que pesa allí la bolsa americana (AM). Actualizar un par de veces al año. */
const PESOS = {f: '30 de noviembre de 2026', AM: .625,
  sp: {AAPL: 8.07, NVDA: 5.77, MSFT: 5.65, GOOGL: 4.87, AMZN: 3.97, AVGO: 2.41, META: 2.18, TSLA: 1.82, LLY: 1.74, BRK: 1.71, MU: 1.45, AMD: 1.33, JPM: 1.29, V: 1.16, XOM: 1.01, JNJ: .97, KO: .58, UNH: .48, NFLX: .4, UBER: .19, O: .08, ZTS: .05},
  mundo: {AAPL: 5.04, MSFT: 3.57, NVDA: 3.51, GOOGL: 3.06, AMZN: 2.47, TSM: 1.66, AVGO: 1.49, META: 1.37, TSLA: 1.19},
  em: {TSM: 16.8, TCEHY: 2.86, BABA: 2.16}, usa: {sp: 100, mundo: 62.86, em: 0}};
const EMP = {AAPL: 'Apple', NVDA: 'NVIDIA', MSFT: 'Microsoft', GOOGL: 'Alphabet (Google)', AMZN: 'Amazon', AVGO: 'Broadcom', META: 'Meta', TSLA: 'Tesla', LLY: 'Eli Lilly', BRK: 'Berkshire Hathaway', MU: 'Micron', AMD: 'AMD', JPM: 'JPMorgan', V: 'Visa', XOM: 'ExxonMobil', JNJ: 'Johnson & Johnson', TSM: 'TSMC', TCEHY: 'Tencent', BABA: 'Alibaba', KO: 'Coca-Cola', UNH: 'UnitedHealth', NFLX: 'Netflix', UBER: 'Uber', O: 'Realty Income', ZTS: 'Zoetis'};
const GRUPO = {sp: 'S&P 500', mundo: 'Mundo', em: 'Emergentes', acc: 'Acciones sueltas'}, FUERA_US = ['BN'];
const grupo = p => !isFund(p) ? 'acc' : /emerg/i.test(p.n) ? 'em' : /500/.test(p.n) ? 'sp' : /world|mund|global/i.test(p.n) ? 'mundo' : null;
/** Suma cada empresa: la que tienes suelta y la parte que va dentro de los fondos. */
function dentro(c) {
  const E = {}, add1 = (k, n, v, f) => { const e = E[k] = E[k] || {n, dir: 0, fon: 0}; e[f] += v; }; let us = 0, sin = 0;
  for (const p of c.pos) {
    const g = grupo(p); if (g === 'acc') { const k = p.tk === 'GOOG' ? 'GOOGL' : p.tk; add1(k, EMP[k] || p.n, p.val, 'dir'); if (p.cur === 'USD' && !FUERA_US.includes(p.tk)) us += p.val; continue; }
    if (!g) { sin += p.val; continue; } us += p.val * PESOS.usa[g] / 100;
    const W = g === 'mundo' ? {...Object.fromEntries(Object.entries(PESOS.sp).map(([k, v]) => [k, v * PESOS.AM])), ...PESOS.mundo} : PESOS[g]; for (const k in W) add1(k, EMP[k], p.val * W[k] / 100, 'fon');
  }
  return {l: Object.values(E).map(e => ({...e, v: e.dir + e.fon})).sort((a, b) => b.v - a.v), us, sin};
}
function dentroCard(c) {
  if (!c.pos.some(p => ['sp', 'mundo', 'em'].includes(grupo(p)))) return ''; const D0 = dentro(c), l = D0.l.slice(0, 10), mx = l[0].v, pc = v => v / c.v * 100, a = l.slice(0, 5).reduce((s, e) => s + e.v, 0), m = l.filter(e => e.dir && e.fon)[0];
  return `<section class="card" id="dentro"><header><h2>Tu cartera por dentro</h2><span>contando lo que va en los fondos</span></header><p>El <b>${num(pc(a), 0)} %</b> de lo que tienes invertido está en cinco empresas, y el <b>${num(pc(D0.us), 0)} %</b> en Estados Unidos.${m ? ` ${esc(m.n)} pesa un ${num(pc(m.v))} %, no el ${num(pc(m.dir))} % que ves al mirar solo tus acciones.` : ''}</p>${leyenda([['c-dir', 'Acciones sueltas', 'sq'], ['c-fon', 'Dentro de los fondos', 'sq']])}
  <div class="st" style="gap:12px">${l.map(e => `<div><div class="row sp nw" style="margin-bottom:5px"><span>${esc(e.n)}</span><span><b>${num(pc(e.v))} %</b> <small class="mut">${eur(e.v, 0)}</small></span></div><div class="bar dos"><i class="c-dir" style="width:${e.dir / mx * 100}%"></i><i class="c-fon" style="width:${e.fon / mx * 100}%"></i></div></div>`).join('')}</div><p class="mut sm">Pesos de los fondos a ${PESOS.f}, según Vanguard. Las empresas pequeñas dentro del fondo mundial son una estimación.${D0.sin ? ` Hay ${eur(D0.sin, 0)} en fondos que no sé desglosar.` : ''}</p></section>`;
}

/* ---- El reparto que quiere y adónde iría la próxima aportación ---- */
function repartoDe(c) { const v = {sp: 0, mundo: 0, em: 0, acc: 0}; c.pos.forEach(p => { const g = grupo(p); if (g) v[g] += p.val; }); return v; }
/** Reparte la aportación entre lo que queda por debajo del objetivo, en proporción a lo que le falta. No vende nada. */
function proxima100(v, o, n) { const T = Object.values(v).reduce((a, x) => a + x, 0) + n, f = Object.fromEntries(Object.keys(v).map(k => [k, Math.max(0, T * (o[k] || 0) / 100 - v[k])])), s = Object.values(f).reduce((a, x) => a + x, 0); return Object.fromEntries(Object.keys(v).map(k => [k, s ? f[k] / s * n : 0])); }
function quieroCard(c) {
  const v = repartoDe(c), T = Object.values(v).reduce((a, x) => a + x, 0); if (!T) return ''; const o = S.meta.reparto?.o, n = S.meta.reparto?.n ?? S.meta.camino?.mes ?? 100, K = Object.keys(GRUPO), A = o && n > 0 && proxima100(v, o, n);
  return `<section class="card" id="reparto"><header><h2>Tu reparto</h2><span>${o ? 'ahora y el que quieres' : 'ahora'}</span></header><div class="st" style="gap:12px">${K.map(k => { const p = v[k] / T * 100; return `<div><div class="row sp nw" style="margin-bottom:5px"><span>${GRUPO[k]}</span><span><b>${num(p, 0)} %</b>${o ? ` <small class="mut">quieres ${num(o[k], 0)} %</small>` : ''}</span></div><div class="bar rit"><i style="width:${p}%"></i>${o ? `<u style="left:${Math.min(99.5, o[k])}%"></u>` : ''}</div></div>`; }).join('')}</div>
  ${A ? `<h3>La próxima aportación</h3><div class="facts">${K.filter(k => A[k] >= .5).map(k => `<div><b>${eur(A[k], 0)}</b><span>a ${k === 'acc' ? 'acciones sueltas' : GRUPO[k]}</span></div>`).join('')}</div><label>Si aportas<input inputmode="decimal" data-c="repn" value="${n}" aria-label="Cuánto aportas"></label><p class="mut sm">Es la cuenta para acercarte al reparto que has puesto, sin vender nada. No es un consejo de inversión.</p>` : '<p>Pon qué parte quieres en cada grupo y Arc te dirá adónde iría la próxima aportación.</p>'}<button class="btn" data-a="repv" style="justify-self:start">${o ? 'Cambiar el reparto' : 'Elegir mi reparto'}</button></section>`;
}
function repartoSheetC() {
  const c = cart(), v = repartoDe(c), T = Object.values(v).reduce((a, x) => a + x, 0), o = S.meta.reparto?.o, K = Object.keys(GRUPO), hoy = {}; K.forEach(k => hoy[k] = Math.round(v[k] / T * 100)); hoy.acc = 100 - hoy.sp - hoy.mundo - hoy.em;
  sheet(`<h2>El reparto que quieres</h2><p class="mut">En porcentaje, tiene que sumar 100. ${o ? '' : 'Sale puesto el que tienes ahora.'}</p><div class="g2">${K.map(k => `<label>${GRUPO[k]}<input id="rp-${k}" inputmode="decimal" value="${(o || hoy)[k] ?? 0}"></label>`).join('')}</div><div class="row"><button class="btn p" data-a="reps">Guardar</button><button class="btn" data-a="close">Cerrar</button></div>`);
}

/* ---- Contra el S&P 500 y el MSCI World ----
   La cartera (meta/valor.r) la calcula el servidor en cada lectura con el precio de lo que ya tenía, así que ingresar dinero no cuenta como ganar.
   Los índices (meta/indices) son dos ETF de iShares en euros que reinvierten dividendos: SXR8 y EUNL. */
function rival() {
  const R = Object.entries(S.meta.valor?.r || {}).sort(), I = S.meta.indices; if (!R.length || !I?.sp || !I?.ms) return null;
  const ini = R[0][0], fin = R.at(-1)[0], xs = []; for (let d = ini; d <= fin && xs.length < 1500; d = add(d, 1)) xs.push(d);
  const serie = o => { const l = Object.entries(o).sort(); let i = 0, u = null; const v = xs.map(d => { while (i < l.length && l[i][0] <= d) u = l[i++][1]; return u; }), b = v[0]; return b ? v.map(x => (x / b - 1) * 100) : null; };
  const yo = serie(Object.fromEntries(R)), sp = serie(I.sp), ms = serie(I.ms), an = o => { const l = Object.entries(o).sort(), b = l.filter(x => x[0] <= add(l.at(-1)[0], -365)).at(-1) || l[0]; return diff(l.at(-1)[0], b[0]) >= 350 ? (l.at(-1)[1] / b[1] - 1) * 100 : null; };
  return yo && sp && ms ? {ini, xs, yo, sp, ms, an: [an(I.sp), an(I.ms)]} : null;
}
function rivalCard() {
  const r = rival(), sin = `<p class="mut sm">Solo cuenta desde ${r ? `el ${fd(r.ini)}` : 'ahora'}. Tu hoja no guarda cuándo compraste cada cosa, y sin esas fechas comparar lo anterior sería inventarlo. Si pasas por el chat el historial de Trading 212 (en CSV) y las fechas de compra del fondo de MyInvestor, se puede calcular también el pasado.</p>`, h = t => `<section class="card" id="rival"><header><h2>Contra el S&amp;P 500 y el MSCI World</h2><span>${r ? `desde el ${fd(r.ini)}` : ''}</span></header>${t}${sin}</section>`;
  if (!r) return h('<p>La comparación empieza con la próxima lectura de tu hoja.</p>'); const n = diff(r.xs.at(-1), r.ini), an = r.an[0] != null && r.an[1] != null ? `<p class="mut sm">En el último año, el S&amp;P 500 ha hecho un ${pct(r.an[0])} y el MSCI World un ${pct(r.an[1])}, en euros.</p>` : '';
  if (n < 1) return h(`<p>Empieza a contar hoy. Mañana verás aquí la primera diferencia.</p>${an}`);
  const [a, b, c] = [r.yo, r.sp, r.ms].map(x => x.at(-1)), d = a - b, e = a - c, fr = x => Math.abs(x) < .3 ? 'igual que' : `${num(Math.abs(x))} puntos por ${x > 0 ? 'encima' : 'debajo'} de`;
  return h(`<div class="facts f3">${[[a, 'tu cartera'], [b, 'S&amp;P 500'], [c, 'MSCI World']].map(([x, t]) => `<div><b class="${x >= 0 ? 'up' : 'dn'}">${pct(x)}</b><span>${t}</span></div>`).join('')}</div><p>Vas ${fr(d)}l S&amp;P 500 y ${fr(e)}l MSCI World.${n < 90 ? ' Es poco tiempo para sacar conclusiones.' : ''}</p>`.replaceAll('quel ', 'que el ') + leyenda([['q-a', 'Tu cartera'], ['q-b', 'S&amp;P 500'], ['q-c', 'MSCI World']]) + graf('rival', {xs: r.xs, s: [{n: 'Tu cartera', v: r.yo, c: 'q-a'}, {n: 'S&P 500', v: r.sp, c: 'q-b'}, {n: 'MSCI World', v: r.ms, c: 'q-c'}], fy: x => num(x) + ' %', h: 160, lab: 'Tu cartera, el S&P 500 y el MSCI World'}) + `${an}<p class="mut sm">Tu cartera se mide por lo que suben o bajan las posiciones y los dividendos, sin contar lo que ingresas. Los índices son dos ETF en euros, con dividendos dentro.</p>`);
}

/* ---- Próximo cobro de dividendos ----
   Yahoo da los dividendos ya repartidos (meta/divs.v: {ticker: [[fecha de corte, importe por acción]]}), pero no los futuros. El siguiente se calcula
   con el de hace un año, 52 semanas después, y los días que cada empresa tarda en pagar. Lo ya anunciado va en ANUNCIADO y manda sobre el cálculo. */
const TARDA = {MSFT: 21, GOOGL: 7, META: 9, KO: 16, O: 15, UNH: 8, ZTS: 41, BN: 15, 'MC.PA': 2};
const RETIENE = {'MC.PA': .25, BN: .25}, ANUNCIADO = [['BN', '2026-12-16', '2026-12-31', .07], ['O', '2026-12-31', '2027-01-15', .2745], ['ZTS', '2027-01-20', '2027-03-02', .55], ['MSFT', '2027-02-18', '2027-03-11', .98]];
const laborable = d => add(d, dow(d) > 4 ? 7 - dow(d) : 0);
function cobros(c) {
  const V = S.meta.divs?.v, t = today(), L = []; if (!V) return null;
  for (const p of c.pos) {
    const e = (V[p.tk] || []).filter(x => x[0] <= t).sort(); if (isFund(p) || !(p.sh > 0) || !(p.val > 0) || !(p.px > 0)) continue;
    const A = ANUNCIADO.filter(x => x[0] === p.tk), lag = TARDA[p.tk] ?? 14, cerca = (a, b) => Math.abs(diff(a, b)) <= 12, an = e.filter(x => x[0] > add(t, -372)), eu = a => a * p.sh * (p.val / (p.sh * p.px)) * (1 - (RETIENE[p.tk] ?? (p.cur === 'USD' ? .15 : .25)));
    const put = (ex, pay, a, si) => { if (pay >= t && pay <= add(t, 366)) L.push({n: p.n, tk: p.tk, ex, pay, v: eu(a), si}); };
    A.forEach(([, ex, pay, a]) => put(ex, pay, a, 1)); e.filter(x => !A.some(q => cerca(q[1], x[0]))).forEach(([ex, a]) => put(ex, laborable(add(ex, lag)), a, 0));
    an.forEach(([ex, a]) => { const x = add(ex, 364); if (x > t && !A.some(q => cerca(q[1], x)) && !e.some(q => cerca(q[0], x))) put(x, laborable(add(x, lag)), an.length > 2 ? e.at(-1)[1] : a, 0); });
  }
  return L.sort((a, b) => a.pay.localeCompare(b.pay));
}
function cobroCard(c) {
  const L = cobros(c); if (!L?.length) return ''; const x = L[0], t = today(), fe = q => `${q.si ? '' : 'hacia el '}${fd(q.pay)}`, tot = L.reduce((a, q) => a + q.v, 0);
  return card('Próximo cobro', x.si ? 'anunciado' : 'estimado', `<div><div class="k0">${eur(x.v)}</div><p>${esc(x.n)}, ${x.si ? 'el ' : ''}${fe(x)}. ${cap(days(diff(x.pay, t)))}.</p></div>${L.length > 1 ? `<ul class="li">${L.slice(1, 6).map(q => `<li><span class="tx">${esc(q.n)}<small>${fe(q)}</small></span><b>${eur(q.v)}</b></li>`).join('')}</ul>` : ''}<p>En los próximos 12 meses, unos <b>${eur(tot)}</b> con las acciones que tienes ahora.</p><p class="mut sm">Los que ponen «hacia» son un cálculo con lo que repartió cada empresa el último año. Va descontada la retención de fuera (15 % en EE. UU., 25 % en Francia y Canadá), no la de España. Si compraste después de la fecha de corte, ese no lo cobras. Los fondos no reparten: lo reinvierten.</p>`);
}
