'use strict';
/* ---------- Panel: línea del día, semana, anillos, constancia, tablero del año ---------- */
const nowMin = () => NOW().getHours() * 60 + NOW().getMinutes();
const ring = (f, txt = '', cls = '') => `<span class="ring ${cls}"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20.500" class="rt"/>${f > 0 ? `<circle cx="24" cy="24" r="20.500" class="rf" pathLength="100" stroke-dasharray="${Math.min(100, f * 100)} 100" transform="rotate(-90 24 24)"/>` : ''}</svg><b>${txt}</b></span>`;
const dayTasks = d => tasksOn(d).filter(x => x.rep || x.date === d);
const endOf = x => /hasta las/.test(x.s || '') ? mins(x.s.slice(-5)) : 0;

/* El día de un vistazo: cada cosa con hora en su sitio y la luz donde estás ahora. */
function dayLine(d) {
  const L = dayItems(d).filter(x => x.h).map(x => { const a = mins(x.h); return {...x, a, b: Math.min(1440, Math.max(a + 45, endOf(x)))}; }), h0 = Math.min(7, ...L.map(x => Math.floor(x.a / 60))), R = (24 - h0) * 60, X = m => Math.max(0, Math.min(100, (m - h0 * 60) / R * 100)), lanes = [];
  L.forEach(x => { let i = lanes.findIndex(e => e <= x.a); if (i < 0) i = lanes.push(0) - 1; lanes[i] = x.b; x.i = i; });
  const n = Math.max(1, lanes.length), H = n > 2 ? 18 : 26, now = X(nowMin()), ticks = [6, 9, 12, 15, 18, 21].filter(h => h > h0);
  return `<div class="tl" style="--now:${now}%"><div class="tr" style="height:${n * (H + 4) + 20}px">${ticks.map(h => `<i class="tk" style="left:${X(h * 60)}%"></i>`).join('')}${L.map(x => `<button class="tb ${x.ok ? 'ok' : ''} ${x.k}" style="left:${X(x.a)}%;width:calc(${X(x.b) - X(x.a)}% - 2px);top:${10 + x.i * (H + 4)}px;height:${H}px" ${x.task ? `data-a="task" data-v="${x.task.id}"` : 'data-a="info"'} title="${esc([x.h, x.t, x.s].filter(Boolean).join(' · '))}" aria-label="${esc(`${x.h} ${x.t}${x.ok ? ', hecho' : ''}`)}">${x.b - x.a >= 120 ? esc(x.t) : ''}</button>`).join('')}<i class="nw1"></i></div><div class="th" aria-hidden="true">${ticks.map(h => `<span style="left:${X(h * 60)}%">${h}</span>`).join('')}</div></div>`;
}
function hero() {
  const t = today(), l = tasksOn(t), hs = habits(), n = l.length + hs.length, k = l.filter(x => x.ok).length + hs.filter(h => marked(h, t)).length, foc = day(t).focus || 0, now = pad(NOW().getHours()) + ':' + pad(NOW().getMinutes()), p = l.filter(x => !x.ok), nx = p.filter(x => x.time >= now).sort((a, b) => a.time.localeCompare(b.time))[0], one = nx || p[0];
  return `<section class="t z day0"><div class="row sp nw" style="align-items:flex-start"><div><p>${cap(DL[dow(t)])}</p><h1>${D(t).getDate()} de ${ML[D(t).getMonth()]}</h1></div>${n ? ring(k / n, `${k}/${n}`, 'lg') : ''}</div>${dayLine(t)}<div class="row sp"><p class="nx">${one ? `${nx ? 'Siguiente' : 'Queda'}: <b>${esc(one.text)}</b>${one.time ? `, ${one.time}` : ''}` : n ? 'Todo hecho por hoy.' : 'Día en blanco.'}${foc ? ` <span class="mut">${foc} min de foco.</span>` : ''}</p><button class="btn p" data-a="focus" data-v="${one?.id || ''}">Modo foco</button></div></section>`;
}

/* Tareas por tramo del día, con «ahora» en el que toca. */
function trozos(l, d, max = 99) {
  const G = [['Mañana', 0, 840], ['Tarde', 840, 1230], ['Noche', 1230, 1440]], pick = l.slice(0, max), m = nowMin(), hr = pick.filter(x => x.time).sort((a, b) => a.time.localeCompare(b.time)), no = pick.filter(x => !x.time);
  const g = (t, x, now) => x.length ? `<div class="tz"><h3>${t}${now ? '<em>ahora</em>' : ''}</h3><ul class="li">${x.map(y => taskLi(y, d)).join('')}</ul></div>` : '';
  return (hr.length ? G.map(([t, a, b]) => g(t, hr.filter(x => mins(x.time) >= a && mins(x.time) < b), d === today() && m >= a && m < b)).join('') + g('Sin hora', no) : `<ul class="li">${no.map(y => taskLi(y, d)).join('')}</ul>`) + (l.length > max ? `<p>y ${l.length - max} más</p>` : '');
}

const weekTasks = () => { const m = mon(today()), w = [0,1,2,3,4,5,6].map(i => { const d = add(m, i), l = dayTasks(d); return {d, n: l.length, k: l.filter(x => x.ok).length}; }); return {w, n: w.reduce((a, x) => a + x.n, 0), k: w.reduce((a, x) => a + x.k, 0)}; };
function weekTile() {
  const t = today(), {w, n, k} = weekTasks(), mx = Math.max(5, Math.min(9, ...[Math.max(...w.map(x => x.n))]));
  return `<section class="t f" data-t="calendario"><button data-a="tab" data-v="calendario">Tareas de la semana</button><div class="row sp nw"><div class="k">${k} <small>de ${n} hechas</small></div>${ring(n ? k / n : 0, n ? `${Math.round(k / n * 100)}%` : '—')}</div><div class="wt e">${w.map(x => { const c = Math.min(mx, x.n), f = x.n ? Math.round(x.k / x.n * c) : 0; return `<button data-a="godia" data-v="${x.d}" class="${x.d === t ? 't0' : ''}" aria-label="${cap(DL[dow(x.d)])}: ${x.k} de ${x.n} hechas"><span>${Array.from({length: mx}, (_, i) => `<i class="${i < f ? 'on' : i < c ? 'of' : ''}"></i>`).reverse().join('')}</span>${DS[dow(x.d)]}</button>`; }).join('')}</div></section>`;
}

/* Tres anillos de la semana. Un entreno cuenta a partir de 20 minutos, como en los widgets. */
function ringsTile() {
  const m = mon(today()), e = acts().filter(a => a.t.slice(0, 10) >= m && a.s >= 1200).length, sl = [0,1,2,3,4,5,6].map(i => slept(add(m, i))).filter(Boolean), h = sl.length ? sl.reduce((a, x) => a + x, 0) / sl.length : 0, {n, k} = weekTasks();
  const R = [['Entreno', e / 3, `${e} de 3`, 'entrenos', 'a'], ['Sueño', h / 8, h ? hm(h) : 'sin datos', 'cuerpo', 'b'], ['Tareas', n ? k / n : 0, `${k} de ${n}`, 'hoy', 'c']];
  return `<section class="t m" data-t="objetivos"><button data-a="tab" data-v="objetivos">Equilibrio de la semana</button><div class="eq"><svg viewBox="0 0 120 120" aria-hidden="true">${R.map(([, f, , , c], i) => { const r = 54 - i * 14; return `<circle cx="60" cy="60" r="${r}" class="q${c} q0"/>${f > 0 ? `<circle cx="60" cy="60" r="${r}" class="q${c}" pathLength="100" stroke-dasharray="${Math.min(100, f * 100)} 100" transform="rotate(-90 60 60)"/>` : ''}`; }).join('')}</svg><div class="ql">${R.map(([t, , v, p, c]) => `<button data-a="tab" data-v="${p}"><i class="q${c}"></i><span>${t}</span><b>${v}</b></button>`).join('')}</div></div></section>`;
}

/* Constancia: un punto por entrenar, otro por cerrar tareas y otro por leer, foco o hábitos. */
function dayScore() { const done = {}; Object.values(S.tasks).forEach(t => { if (t.doneOn) done[t.doneOn] = 1; else if (t.done && t.date) done[t.date] = 1; for (const d in t.on || {}) if (t.on[d]) done[d] = 1; }); const tr = {}; acts().forEach(a => { if (a.s >= 1200) tr[a.t.slice(0, 10)] = 1; }); return d => { const x = [tr[d] && 'entreno', done[d] && 'tareas', (pagesOn(d) || day(d).focus || Object.values(day(d).h || {}).some(Boolean)) && 'lectura, foco o hábitos'].filter(Boolean); return x; }; }
function steadyTile() {
  const t = today(), W = innerWidth < 700 ? 18 : 26, sc = dayScore(), m0 = add(mon(t), -7 * (W - 1)), c = [], n = Array.from({length: 28}, (_, i) => sc(add(t, -i)).length > 0).filter(Boolean).length;
  for (let i = 0; i < W * 7; i++) { const d = add(m0, i), x = d <= t ? sc(d) : []; c.push(`<i class="${d > t ? 'fu' : 'l' + x.length} ${d === t ? 't' : ''}" ${d <= t ? `data-a="info" title="${cap(DL[dow(d)])} ${fd(d)}: ${x.join(', ') || 'sin actividad'}"` : ''}></i>`); }
  return `<section class="t c8"><div class="tt">Constancia</div><div class="k">${n} <small>de los últimos 28 días con actividad</small></div><div class="hm e" style="--w:${W}" role="img" aria-label="Actividad de las últimas ${W} semanas">${c.join('')}</div><div class="row sp hk"><span>${fd(m0)}</span><span class="row" style="gap:5px">menos <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i> más</span></div></section>`;
}

/* El año en semanas: más clara cuantos más objetivos cumplen el mínimo. */
const yearNow = () => { const t = today(); return t < '2027-01-01' ? 2027 : +t.slice(0, 4); };
function yearWeeks(Y) {
  const t = today(), G = goals(), wk = G.filter(g => g.min), out = []; let left = 0;
  for (let m = mon(Y + '-01-01'); m <= Y + '-12-31'; m = add(m, 7)) { const e = add(m, 6), n = wk.filter(g => g.wk?.[m] === true).length, f = wk.length ? n / wk.length : 0, due = G.filter(g => g.due >= m && g.due <= e && g.due.startsWith(Y)).map(g => g.amb || g.name); if (e >= t) left++;
    out.push(`<i class="${f > .75 ? 'l3' : f > .4 ? 'l2' : f > 0 ? 'l1' : m > t ? 'l0 fu' : 'l0'} ${m <= t && t <= e ? 't' : ''} ${due.length ? 'g' : ''}" data-a="info" title="${esc(`Semana del ${fd(m)}: ${m > t ? 'por venir' : `${n} de ${wk.length} con el mínimo`}${due.length ? `. Vence ${due.join(', ')}` : ''}`)}"></i>`); }
  return {html: `<div class="yw" role="img" aria-label="Las semanas de ${Y}">${out.join('')}</div>`, left};
}
const goalRing = g => { const k = g.steps.filter(s => s.ok).length, n = g.steps.length, w = wkOk(g, yearNow()); return n ? ring(k / n, `${k}/${n}`) : ring(w / 52, `${w}/52`); };
function boardTile() {
  const t = today(), Y = yearNow(), m = mon(t), G = goals().filter(g => !g.done), W = weekly(), ok = W.filter(g => g.wk?.[m] === true).length, y = yearWeeks(Y), st = Y + '-01-01';
  if (!G.length) return tile('objetivos', 'w', `${big('Por definir')}<p>Añade el primero</p>`);
  return tile('objetivos', 'z', `<div class="row sp" style="align-items:flex-end"><div class="k yn">${Y}</div><p>${t < st ? `Empieza ${days(diff(st, t))}` : `Quedan ${y.left} semanas`}${W.length ? `. Esta semana, ${ok} de ${W.length} con el mínimo` : ''}</p></div>${y.html}<div class="gb">${G.map(g => `<div>${goalRing(g)}<button data-a="tab" data-v="objetivos"><b>${esc((g.amb || g.name).split(' · ')[0])}</b><span>${esc(g.min || g.name)}</span></button>${g.min ? ck('gwk', `${g.id}|${m}|1`, g.wk?.[m] === true, `Mínimo cumplido esta semana: ${g.amb || g.name}`) : ''}</div>`).join('')}</div>`);
}

/* El año en cifras. Si el historial de entrenos empieza a mitad de año, lo dice. */
function yearTile() {
  const Y = today().slice(0, 4), A = acts().filter(a => a.t.startsWith(Y)), first = acts().at(-1)?.t.slice(0, 10) || '', since = first > Y + '-01-15' ? ` desde el ${fd(first)}` : '', km = A.filter(a => isRun(a.k)).reduce((s, a) => s + a.d, 0), tk = Object.values(S.tasks).reduce((s, x) => s + ((x.doneOn || (x.done && x.date) || '').startsWith(Y) ? 1 : 0) + Object.keys(x.on || {}).filter(d => x.on[d] && d.startsWith(Y)).length, 0), v = films('vista').filter(f => f.d?.startsWith(Y)).length, p = Math.max(lbTot()?.ny || 0, v), b = books('leido').filter(x => x.d?.startsWith(Y)).length, c = cart();
  const N = [[A.length, `entrenos${since}`, 'entrenos'], [num(km, 0), `km corridos${since}`, 'entrenos'], [p, 'películas', 'peliculas'], [b, b === 1 ? 'libro' : 'libros', 'lectura'], [tk, 'tareas hechas', 'hoy'], c && [eur(c.tot, 0), 'en la cartera', 'inversiones']].filter(x => x && x[0] !== 0 && x[0] !== '0' && active().includes(x[2]));
  return N.length < 2 ? '' : `<section class="t z yt"><div class="tt">${Y} en cifras</div><div class="yc">${N.map(([n, l, p]) => `<button data-a="tab" data-v="${p}"><b>${n}</b><span>${l}</span></button>`).join('')}</div></section>`;
}

/* Sueño en arco y siete cápsulas; el agua, en un vaso. */
function sleepArc(d) {
  const h = slept(d), f = Math.min(1, (h || 0) / 10), a = Math.PI * (1 - f), x = 100 + 84 * Math.cos(a), y = 98 - 84 * Math.sin(a);
  return `<div class="sa"><svg viewBox="0 0 200 110" aria-hidden="true"><path d="M16 98a84 84 0 0 1 168 0" class="s0"/>${h ? `<path d="M16 98a84 84 0 0 1 168 0" pathLength="100" stroke-dasharray="${f * 100} 200" class="s1"/><circle cx="${x}" cy="${y}" r="11" class="s2"/>` : ''}</svg><div class="k">${h ? hm(h) : '—'}</div></div>`;
}
const sleepCaps = d => `<div class="cp">${[6,5,4,3,2,1,0].map(i => { const x = add(d, -i), h = slept(x); return `<div title="${fd(x)}: ${h ? hm(h) : 'sin datos'}"><span><i style="height:${h ? Math.min(100, h / 9 * 100) : 0}%"></i></span>${DS[dow(x)][0]}</div>`; }).join('')}</div>`;
function glass(w, big) {
  const f = Math.min(1, w / 8), y = 112 - f * 92, o = S.pour != null ? 112 - Math.min(1, S.pour / 8) * 92 : null;
  return `<svg class="gl ${big ? 'xl' : ''}" viewBox="0 0 100 124" role="img" aria-label="${w} de 8 vasos"><defs><clipPath id="gc${big ? 1 : 0}"><path d="M14 10h72l-9 98a6 6 0 0 1-6 5H29a6 6 0 0 1-6-5z"/></clipPath></defs><g clip-path="url(#gc${big ? 1 : 0})"><g ${o != null ? `class="po" style="--o:${o - y}px"` : ''}><rect x="0" y="${y}" width="100" height="124" class="g1"/><rect x="0" y="${y}" width="100" height="2.500" class="g2"/></g></g><path d="M12 8l10 100a8 8 0 0 0 8 7h40a8 8 0 0 0 8-7L88 8" class="g3"/>${[2, 4, 6].map(i => `<path d="M${72 + i * .9} ${112 - i / 8 * 92}h7" class="g4"/>`).join('')}</svg>`;
}
