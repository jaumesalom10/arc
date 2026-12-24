'use strict';
/* ---------- Entrenos: cómo llegas hoy, calendario, músculos, marcas y camino a la carrera ---------- */
const TIPO = k => isRun(k) ? 'run' : isGym(k) ? 'gym' : /Ride/.test(k) ? 'bici' : 'otro';
const TN = {run: 'Carrera', gym: 'Fuerza', bici: 'Bici', otro: 'Otros'};
// Un entreno cuenta desde 20 minutos. En fuerza, Garmin solo da el tiempo en movimiento (sin descansos), así que bastan 8.
const cuenta = a => a.s >= (isGym(a.k) ? 480 : 1200);
const entrenosDe = m => acts().filter(a => a.t.slice(0, 10) >= m && a.t.slice(0, 10) <= add(m, 6) && cuenta(a));
const durac = s => s >= 3600 ? hm(s / 3600).replace(/ /g, '\u00a0') : `${Math.round(s / 60)}\u00a0min`;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

/* Qué trabaja cada ejercicio: [patrón, principal, ayudan]. El orden importa: gana el primero que encaja. */
const MUS = {pecho: 'Pecho', hombro: 'Hombro', trapecio: 'Trapecio', dorsal: 'Dorsal', biceps: 'Bíceps', triceps: 'Tríceps', ante: 'Antebrazo', abdomen: 'Abdomen', oblicuo: 'Oblicuos', lumbar: 'Lumbar', gluteo: 'Glúteo', cuadri: 'Cuádriceps', femoral: 'Femoral', gemelo: 'Gemelo'};
const EJM = [
  [/upright row|shrug/, 'trapecio', 'hombro'], [/face pull|reverse fly|rear delt/, 'hombro', 'trapecio'], [/(lateral|front) raise/, 'hombro', ''], [/shoulder press|military press|overhead press|push press|arnold/, 'hombro', 'triceps'],
  [/leg curl|hamstring curl|nordic/, 'femoral', ''], [/leg extension/, 'cuadri', ''], [/(leg|knee) raise/, 'abdomen', ''], [/calf raise/, 'gemelo', ''],
  [/squat|leg press|lunge|step ?up|depth jump|box jump|split jack|wall sit/, 'cuadri', 'gluteo'], [/hip thrust|hip raise|glute|bridge|abduction/, 'gluteo', 'femoral'], [/romanian|stiff|straight leg|good morning/, 'femoral', 'gluteo lumbar'], [/deadlift|kettlebell swing/, 'gluteo', 'femoral lumbar'], [/hyperextension|back extension|superman/, 'lumbar', 'gluteo'],
  [/triceps|pressdown|skull|\bdips?\b|close grip bench/, 'triceps', ''], [/\brow\b|pull ?up|chin ?up|pull ?down|pullover/, 'dorsal', 'biceps'], [/bench press|chest press|push ?up|flye?\b/, 'pecho', 'triceps hombro'],
  [/wrist|farmer|reverse curl/, 'ante', ''], [/curl/, 'biceps', 'ante'], [/side plank|twist|oblique|chop/, 'oblicuo', 'abdomen'], [/plank|crunch|sit ?up|core|dead ?bug|v ?up|rollout|hollow/, 'abdomen', 'oblicuo']];
const musDe = c => { const x = EJM.find(([r]) => r.test(c)); return x ? {p: x[1], s: x[2] ? x[2].split(' ') : []} : null; };
/* Series por músculo en los últimos n días: enteras en el principal y medias en los que ayudan. */
function series(n, hasta = today()) {
  const from = add(hasta, 1 - n), o = {}, put = (m, k, v) => { const x = o[m] = o[m] || {n: 0, e: {}}; x.n += v; x.e[k] = (x.e[k] || 0) + v; };
  const pr = {}; let tot = 0, ses = 0; for (const a of acts()) { const d = a.t.slice(0, 10); if (!a.ej || d < from || d > hasta) continue; ses++; for (const x of a.ej) { const m = musDe(x.c), s = x.s || 0; if (!m || !s) continue; tot += s; pr[m.p] = (pr[m.p] || 0) + s; put(m.p, x.c, s); m.s.forEach(k => put(k, x.c, s / 2)); } }
  return {o, pr, tot, ses};
}
// Nivel por series a la semana: 0 nada, 1 menos de 4, 2 de 4 a 9, 3 desde 10.
const nivel = (n, dias) => { const w = n / (dias / 7); return !n ? 0 : w < 4 ? 1 : w < 10 ? 2 : 3; };

/* Cuerpo de frente y de espalda. Se dibuja la mitad derecha y se refleja. */
const CUERPO = {
  f: [['', 'M50 3C57 3 60 9 59 16C58 23 55 27 50 27ZM50 27L55 25L56 32L50 34Z'], ['trapecio', 'M57 27L59 32L69 36L57 38L52 36Z'], ['hombro', 'M70 37C79 37 84 44 83 55C78 54 73 50 69 43Z'], ['pecho', 'M51 39L67 39C71 45 73 51 71 57C65 63 56 62 51 59Z'], ['biceps', 'M74 55C78 57 82 58 84 59C86 68 85 76 82 82C77 80 73 68 74 55Z'], ['ante', 'M82 85C86 83 88 85 89 89C91 98 91 106 90 113L85 113C83 105 80 95 82 85Z'], ['', 'M85 116L90 116C93 120 92 127 88 128C85 127 84 121 85 116Z'], ['abdomen', 'M51 63L60 65C61 77 60 91 57 103L51 108Z'], ['oblicuo', 'M62 65L71 60C70 72 69 83 71 94L60 104C62 91 63 78 62 65Z'], ['', 'M51 111L59 106L71 97C73 101 73 104 73 107L52 116Z'], ['cuadri', 'M52 119L73 110C77 126 75 144 70 158L58 158C53 144 51 132 52 119Z'], ['', 'M58 161L70 161C71 165 70 169 69 171L59 171C58 168 57 165 58 161Z'], ['gemelo', 'M66 174L70 174C74 184 72 195 69 204L67 204C68 194 68 184 66 174Z'], ['', 'M58 174L64 174C66 185 66 196 65 207L61 207C58 196 56 185 58 174ZM60 210L69 208L73 217L60 218Z']],
  e: [['', 'M50 3C57 3 60 9 59 16C58 23 55 27 50 27Z'], ['trapecio', 'M50 28L55 27L58 33L69 37L58 50L50 68Z'], ['hombro', 'M71 37C79 37 84 44 83 55C78 54 72 51 66 44Z'], ['dorsal', 'M60 51L66 47L73 54C73 63 72 70 69 78L57 91L51 83L51 70Z'], ['triceps', 'M75 56C79 57 82 58 84 59C86 68 85 76 82 82C77 80 74 68 75 56Z'], ['ante', 'M82 85C86 83 88 85 89 89C91 98 91 106 90 113L85 113C83 105 80 95 82 85Z'], ['', 'M85 116L90 116C93 120 92 127 88 128C85 127 84 121 85 116Z'], ['lumbar', 'M51 87L57 94L68 83L70 98L51 104Z'], ['gluteo', 'M51 107L71 101C77 108 77 118 73 124C65 128 56 126 51 122Z'], ['femoral', 'M52 127C59 130 67 130 74 127C76 140 73 150 70 159L58 159C53 148 51 138 52 127Z'], ['gemelo', 'M58 164L70 164C75 175 72 187 68 196L61 196C56 187 55 175 58 164Z'], ['', 'M61 199L68 199L68 208L73 214L60 217Z']]};
function cuerpo(S0, dias, sel) {
  const lado = k => { const h = CUERPO[k].map(([m, d]) => `<path d="${d}" class="${m ? `m${nivel(S0.o[m]?.n || 0, dias)}` : 'mb0'}${m && sel === m ? ' on' : ''}" ${m && sel !== undefined ? `data-a="mus" data-v="${m}"` : ''}/>`).join(''); return `<g transform="translate(-.5 0)">${h}</g><g transform="matrix(-1 0 0 1 100.5 0)">${h}</g>`; };
  return `<svg class="bm" viewBox="0 0 208 222" role="img" aria-label="Músculos trabajados, de frente y de espalda">${lado('f')}<g transform="translate(108 0)">${lado('e')}</g></svg>`;
}
const nser = n => `${num(n)} ${n === 1 ? 'serie' : 'series'}`;

/* ---------- Cómo llegas hoy: compara tu noche con tu media de 28 días y lo cuenta en claro ---------- */
function llegas() {
  const t = today(), d = [t, add(t, -1)].find(x => rest(x).h || rest(x).vfc || rest(x).fc); if (!d) return null;
  const r = rest(d), av = k => { const l = Array.from({length: 28}, (_, i) => rest(add(d, -i - 1))[k]).filter(x => x != null); return l.length >= 7 ? l.reduce((a, x) => a + x, 0) / l.length : null; };
  const L = [], put = (n, v, mal, x) => L.push({n, v, mal, x}), mv = av('vfc'), mf = av('fc'), h = slept(d);
  // Si los dos relojes no se ponen de acuerdo en el sueño, se dice y no se da por bueno.
  const z = zd(d).h, w = move(d).h, dudo = !day(d).sleep?.up && z && w && Math.abs(z - w) > 1.5;
  if (h) put('Sueño', hm(h), dudo ? Math.max(1, h < 6 ? 2 : 1) : h < 6 ? 2 : h < 7 ? 1 : 0, dudo ? `Zepp dice ${hm(z)} y Garmin ${hm(w)}. No coinciden: fíate de cómo te notas.` : h < 6 ? 'Poco. Con menos de 6 horas rindes peor y te recuperas más lento.' : h < 7 ? 'Algo corto. Intenta llegar a 7 horas.' : 'Bien. Has dormido lo que necesitas para entrenar.');
  if (r.vfc && mv) { const p = r.vfc / mv; put('Variabilidad (VFC)', `${num(r.vfc, 0)} ms`, p < .85 ? 2 : p < .93 ? 1 : 0, `${p < .93 ? 'Por debajo de' : p > 1.07 ? 'Por encima de' : 'En'} tu media (${num(mv, 0)}). ${p < .93 ? 'El cuerpo sigue recuperándose de algo: poco sueño, estrés o carga.' : 'El cuerpo está recuperado.'}`); }
  if (r.fc && mf) { const p = r.fc - mf; put('Pulso en reposo', `${num(r.fc, 0)} ppm`, p >= 6 ? 2 : p >= 3 ? 1 : 0, `${p >= 3 ? `${num(p, 0)} más que` : p <= -3 ? `${num(-p, 0)} menos que` : 'En'} tu media (${num(mf, 0)}). ${p >= 3 ? 'Suele subir con cansancio, alcohol o si estás incubando algo.' : 'Buena señal.'}`); }
  const ef = n => acts().filter(a => a.t.slice(0, 10) > add(t, -n)).reduce((s, a) => s + a.e, 0), ac = ef(7), ch = ef(28) / 4;
  const q = ch ? ac / ch : 1; if (ch >= 10) { put('Carga de la semana', q > 1.5 ? 'muy alta' : q > 1.3 ? 'alta' : q < .8 ? 'baja' : 'estable', q > 1.5 ? 2 : q > 1.3 ? 1 : 0, q > 1.3 ? 'Has subido bastante respecto a tu mes. Mantén o baja unos días.' : q < .8 ? 'Llevas menos de lo habitual en tu mes.' : 'En línea con tu mes.'); }
  const b = hooper(t); if (b) put('Cómo te notas', `${b} de 28`, b >= 20 ? 2 : b >= 15 ? 1 : 0, b >= 20 ? 'Te notas muy cargado.' : b >= 15 ? 'Te notas algo cargado.' : 'Te notas bien.');
  if (L.length < 2) return null;
  const p = L.reduce((a, x) => a + x.mal, 0), g = p >= 4 ? 2 : p >= 2 ? 1 : 0;
  return {d, L, g, t: ['Luz verde', 'Entrena, sin apretar', 'Hoy, suave o descanso'][g], x: [q < .8 ? 'Estás descansado. Como vienes de unos días flojos, empieza con algo corto y fácil.' : 'Buen día para la sesión fuerte de la semana.', 'Haz lo que toque, pero baja un punto la intensidad.', 'Un paseo, movilidad o un rodaje muy corto suman igual.'][g]};
}
function llegasCard() {
  const e = llegas(); if (!e) return '';
  return `<section class="card lg0 g${e.g}"><header><h2>Cómo llegas hoy</h2><span>${e.d === today() ? 'noche de hoy' : `noche del ${fd(e.d)}`}</span></header><div><div class="k0">${e.t}</div><p class="mut">${e.x}</p></div><ul class="sg">${e.L.map(x => `<li><i class="s${x.mal}"></i><div><b>${x.n}</b><p>${x.x}</p></div><span>${x.v}</span></li>`).join('')}</ul><p class="mut sm">Orientación hecha con tus datos, no es un consejo médico.</p></section>`;
}

/* ---------- Lo que toca: la próxima sesión del plan, con sus bloques ---------- */
const bloques = s => s.b?.length ? `<ol class="bq">${s.b.map(([a, b]) => `<li><b>${esc(a)}</b>${b ? `<span>${esc(b)}</span>` : ''}</li>`).join('')}</ol>` : '';
const proxima = () => { const t = today(), m = mon(t); return [...planWeek(m), ...planWeek(add(m, 7))].filter(s => !s.ok && s.date >= t).sort((a, b) => a.date.localeCompare(b.date))[0]; };
function tocaCard() {
  const s = proxima(); if (!s) return S.meta.plan ? '' : card('Próxima sesión', 'sin plan', '<p>El plan lo preparamos juntos en el chat. Cuando esté, aquí verás qué toca cada día, paso a paso, y podrás marcarlo.</p>');
  return card('Próxima sesión', cap(days(diff(s.date, today()))), `<div><div class="k0">${esc(s.n)}</div><p class="mut">${[cap(DL[dow(s.date)]) + ' ' + fd(s.date), s.km && num(s.km) + ' km', s.min && s.min + ' min'].filter(Boolean).join(' · ')}</p></div>${bloques(s)}<div class="row"><button class="btn p" data-a="sok" data-v="${s.key}">Marcar hecha</button><button class="btn" data-a="sess" data-v="${s.key}">Ver o mover</button></div>`);
}

/* ---------- Mes: lo hecho en color y lo previsto en contorno ---------- */
function mesCard() {
  const t = today(), f = S.tm || t.slice(0, 7), y = +f.slice(0, 4), mo = +f.slice(5) - 1, ini = f + '-01', fin = iso(new Date(y, mo + 1, 0, 12)), by = {}, pl = {};
  acts().forEach(a => { const d = a.t.slice(0, 10); if (d >= ini && d <= fin) (by[d] = by[d] || []).unshift(a); });
  const c = [], list = Object.values(by).flat(), seg = list.reduce((a, x) => a + x.s, 0); let np = 0, nh = 0;
  for (let m = mon(ini); m <= fin; m = add(m, 7)) planWeek(m).forEach(s => { if (s.date < ini || s.date > fin) return; np++; if (s.ok) nh++; if (!s.act) (pl[s.date] = pl[s.date] || []).push(s); });
  for (let d = mon(ini); d <= add(mon(fin), 6); d = add(d, 1)) { if (d < ini || d > fin) { c.push('<span></span>'); continue; }
    const A = by[d] || [], Q = pl[d] || [], lab = [...A.map(a => a.n), ...Q.map(s => `${s.n} (${s.ok ? 'hecho' : 'previsto'})`)].join(', ');
    c.push(`<button data-a="tday" data-v="${d}" class="${d === t ? 't0' : ''} ${d > t ? 'fu' : ''}" aria-label="${cap(DL[dow(d)])} ${D(d).getDate()}: ${esc(lab || 'nada')}"><b>${D(d).getDate()}</b>${A.map(a => `<i class="c-${TIPO(a.k)}"><u>${a.d && !isGym(a.k) ? num(a.d) + ' km' : durac(a.s)}</u></i>`).join('')}${Q.map(s => `<i class="c-${s.k === 'run' ? 'run' : s.k === 'gym' ? 'gym' : 'otro'} ${s.ok ? '' : 'pv'}"><u>${s.km ? num(s.km) + ' km' : s.k === 'gym' ? 'fuerza' : 'plan'}</u></i>`).join('')}</button>`); }
  const ks = ['run', 'gym', 'bici', 'otro'].filter(k => list.some(a => TIPO(a.k) === k) || k === 'run' || k === 'gym');
  return `<section class="card"><div class="row sp nw"><div><h2>${cap(ML[mo])}${y === +t.slice(0, 4) ? '' : ' ' + y}</h2><p class="mut sm">${list.length ? `${plural(list.length, 'entreno', 'entrenos')}, ${durac(seg)}` : ini > t ? 'Por venir' : 'Sin entrenos'}${np ? `. Plan: ${nh} de ${np} hechos` : ''}</p></div><div class="row nw"><button class="btn" data-a="tmes" data-v="-1" aria-label="Mes anterior">←</button><button class="btn" data-a="tmes" data-v="1" aria-label="Mes siguiente">→</button></div></div><div class="mes"><div class="md" aria-hidden="true">${DS.map(x => `<span>${x[0]}</span>`).join('')}</div>${c.join('')}</div><div class="row lgd">${ks.map(k => `<span><i class="c-${k}"></i>${TN[k]}</span>`).join('')}${np ? '<span><i class="c-run pv"></i>Previsto</span>' : ''}</div></section>`;
}
function tdaySheet(d) {
  const A = actsOn(d), Q = planWeek(mon(d)).filter(s => s.date === d && !s.act);
  sheet(`<h2>${cap(DL[dow(d)])} ${fd(d)}</h2>${A.length || Q.length ? `<ul class="li">${A.map(a => `<li><button class="tx" data-a="act" data-v="${a.id}">${esc(a.n)}<small>${actTxt(a).split(' · ').slice(1).join(' · ')}</small></button></li>`).join('')}${Q.map(s => `<li><button class="tx" data-a="sess" data-v="${s.key}">${esc(s.n)}<small>${[s.km && num(s.km) + ' km', s.ok ? 'hecho' : 'previsto'].filter(Boolean).join(' · ')}</small></button></li>`).join('')}</ul>` : `<p class="mut">${d > today() ? 'Nada previsto.' : 'Sin entreno.'}</p>`}<button class="btn" data-a="close">Cerrar</button>`);
}

/* ---------- Constancia: 12 semanas contra el objetivo de 3 ---------- */
function semanasCard() {
  const t = today(), m = mon(t), W = Array.from({length: 12}, (_, i) => { const x = add(m, -7 * (11 - i)); return {m: x, l: entrenosDe(x)}; }), ok = W.filter(w => w.l.length >= 3).length, mx = Math.max(4, ...W.map(w => w.l.length)), OR = ['run', 'gym', 'bici', 'otro'];
  return card('Entrenos por semana', `${ok} de 12 cumplidas`, `<div class="ew" style="--mx:${mx}">${W.map((w, i) => `<div class="${i === 11 ? 'n' : ''}" title="Semana del ${fd(w.m)}: ${plural(w.l.length, 'entreno', 'entrenos')}"><span>${OR.flatMap(k => w.l.filter(a => TIPO(a.k) === k)).map(a => `<i class="c-${TIPO(a.k)}"></i>`).join('')}</span><b>${w.l.length}</b></div>`).join('')}<u style="bottom:calc(24px + (100% - 24px)*3/${mx})"></u></div><p class="mut sm">Últimas 12 semanas. La línea es tu objetivo: 3 por semana. Cuentan los de 20 minutos o más.</p>`);
}
function repartoCard() {
  const t = today(), l = acts().filter(a => a.t.slice(0, 10) > add(t, -90)), tot = l.reduce((s, a) => s + a.s, 0); if (!tot) return '';
  const P = ['run', 'gym', 'bici', 'otro'].map(k => { const x = l.filter(a => TIPO(a.k) === k); return {k, n: x.length, f: x.reduce((s, a) => s + a.s, 0) / tot, s: x.reduce((s, a) => s + a.s, 0)}; }).filter(x => x.n).sort((a, b) => b.f - a.f); let o = 0;
  return card('En qué se va tu tiempo', '90 días', `<div class="eq"><svg viewBox="0 0 120 120" aria-hidden="true" class="dn0">${P.map(p => { const x = `<circle cx="60" cy="60" r="50" class="z-${p.k}" pathLength="100" stroke-dasharray="${Math.max(.5, p.f * 100 - (P.length > 1 ? 1.5 : 0))} 100" stroke-dashoffset="${-o}" transform="rotate(-90 60 60)"/>`; o += p.f * 100; return x; }).join('')}<text x="60" y="60">${l.length}</text><text x="60" y="76" class="b">entrenos</text></svg><div class="rp">${P.map(p => `<div><i class="c-${p.k}"></i><span>${TN[p.k]}</span><b>${num(p.f * 100, 0)} %</b><small>${plural(p.n, 'sesión', 'sesiones')}, ${durac(p.s)}</small></div>`).join('')}</div></div>`);
}

/* ---------- Fuerza ---------- */
function musCard() {
  const n = S.mr || 28, X = series(n), sel = S.mus && X.o[S.mus] !== undefined ? S.mus : S.mus && MUS[S.mus] ? S.mus : null, l = Object.keys(MUS).map(k => [k, X.o[k]?.n || 0]).sort((a, b) => b[1] - a[1]), mx = l[0][1] || 1, cero = l.filter(x => !x[1]).map(x => MUS[x[0]].toLowerCase());
  const chips = `<div class="chips">${[[7, '7 días'], [28, '28 días'], [90, '90 días']].map(([v, t]) => `<button class="chip" data-a="mr" data-v="${v}" aria-pressed="${n === v}">${t}</button>`).join('')}</div>`;
  const det = sel ? `<div class="md0"><div class="row sp nw"><h3>${MUS[sel]}</h3><button class="btn" data-a="mus" data-v="">Ver todos</button></div>${X.o[sel] ? `<p class="mut sm">${nser(Math.round(X.o[sel].n * 10) / 10)}, unas ${num(X.o[sel].n / (n / 7))} por semana.</p><ul class="li">${Object.entries(X.o[sel].e).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c, v]) => `<li><span class="tx">${esc(cap(ejer(c)))}${musDe(c).p === sel ? '' : '<small>ayuda, cuenta la mitad</small>'}</span><b>${num(v)}</b></li>`).join('')}</ul>` : `<p>Nada en los últimos ${n} días.</p>`}</div>`
    : `<div class="mu">${l.map(([k, v]) => `<button data-a="mus" data-v="${k}"><span>${MUS[k]}</span><b>${num(v)}</b><em><i class="m${nivel(v, n)}" style="width:${v / mx * 100}%"></i></em></button>`).join('')}</div>`;
  return `<section class="card"><div class="row sp"><div><h2>Mapa muscular</h2><p class="mut sm">${X.ses ? `${nser(X.tot)} en ${plural(X.ses, 'sesión', 'sesiones')} de fuerza` : 'Sin sesiones de fuerza en este periodo'}</p></div>${chips}</div><div class="mm"><div>${cuerpo(X, n, sel)}<div class="row sp mut fl0"><span>De frente</span><span>De espalda</span></div><div class="row lgd" aria-label="Series por semana"><span><i class="m0"></i>nada</span><span><i class="m1"></i>menos de 4</span><span><i class="m2"></i>4 a 9</span><span><i class="m3"></i>10 o más</span></div></div>${det}</div><p class="mut sm">El color va por series a la semana. Cuenta lo que registras en Garmin; correr y la bici no suman aquí.${X.ses && cero.length && cero.length < 9 ? ` <b>Sin trabajar:</b> ${cero.join(', ')}.` : ''}</p></section>`;
}
const conPeso = () => { const o = {}; [...acts()].reverse().forEach(a => (a.ej || []).forEach(x => { if (x.w && x.s) (o[x.c] = o[x.c] || []).push({d: a.t.slice(0, 10), w: x.w, s: x.s, r: x.r ? Math.round(x.r / x.s) : 0}); })); return Object.entries(o).filter(([, l]) => l.length >= 3).sort((a, b) => b[1].length - a[1].length || b[1].at(-1).d.localeCompare(a[1].at(-1).d)); };
const chispa = l => { const v = l.slice(-12).map(x => x.w), lo = Math.min(...v), hi = Math.max(...v), X = i => 3 + i / Math.max(1, v.length - 1) * 90, Y = w => hi === lo ? 16 : 28 - (w - lo) / (hi - lo) * 24; return `<svg class="cs" viewBox="0 0 96 32" aria-hidden="true"><path d="${v.map((w, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(w).toFixed(1)).join('')}"/><circle cx="${X(v.length - 1)}" cy="${Y(v.at(-1))}" r="3"/></svg>`; };
function marcasCard() {
  const L = conPeso(); if (!L.length) return card('Tus marcas', '', '<p class="mut">Cuando registres el peso de un ejercicio en tres sesiones, aquí verás si subes.</p>');
  return card('Tus marcas', 'peso máximo de cada sesión', `<ul class="li mk">${L.slice(0, S.allm ? 99 : 6).map(([c, l]) => { const u = l.at(-1), b = Math.max(...l.map(x => x.w)), df = u.w - l[0].w; return `<li><span class="tx">${esc(cap(ejer(c)))}<small>${fd(u.d)}: ${u.s}${u.r ? ` × ${u.r}` : ' series'}${b > u.w ? `. Tope ${num(b)}\u00a0kg` : ''}</small></span>${chispa(l)}<span class="pk"><b>${num(u.w)} kg</b><small class="${df > 0 ? 'up' : ''}">${df ? `${sgn(df)}${num(Math.abs(df))} kg` : 'igual'}</small></span></li>`; }).join('')}</ul>${L.length > 6 ? `<button class="btn" data-a="allm">${S.allm ? 'Ver menos' : `Ver los ${L.length}`}</button>` : ''}<p class="mut sm">La diferencia es entre tu primera sesión registrada y la última.</p>`);
}
function volumenCard() {
  const m = mon(today()), W = Array.from({length: 12}, (_, i) => { const x = add(m, -7 * (11 - i)); return {m: x, n: acts().filter(a => a.ej && a.t.slice(0, 10) >= x && a.t.slice(0, 10) <= add(x, 6)).reduce((s, a) => s + a.ej.reduce((q, e) => q + (e.s || 0), 0), 0)}; }), mx = Math.max(1, ...W.map(w => w.n)); if (!W.some(w => w.n)) return '';
  return card('Series por semana', '12 semanas', `<div class="vb" style="height:150px" role="img" aria-label="Series de fuerza por semana">${W.map((w, i) => `<div class="${i === 11 ? 'n' : ''}" title="Semana del ${fd(w.m)}: ${nser(w.n)}"><em>${w.n || ''}</em><i style="height:${w.n / mx * 104}px;${w.n ? '' : 'visibility:hidden'}"></i><span>${i % 4 === 0 && i < 10 || i === 11 ? fd(w.m) : ''}</span></div>`).join('')}</div>`);
}

const GRU = [['Empuje', ['pecho', 'hombro', 'triceps'], 'pecho, hombro y tríceps'], ['Tirón', ['dorsal', 'trapecio', 'biceps', 'ante'], 'espalda y bíceps'], ['Pierna', ['cuadri', 'femoral', 'gluteo', 'gemelo'], 'cuádriceps, femoral, glúteo y gemelo'], ['Core', ['abdomen', 'oblicuo', 'lumbar'], 'abdomen y lumbar']];
function gruposCard() {
  const X = series(28); if (!X.tot) return ''; const G = GRU.map(([n, l, d]) => ({n, d, v: l.reduce((a, k) => a + (X.pr[k] || 0), 0)})), mx = Math.max(...G.map(g => g.v)), p = G[2].v;
  return card('Equilibrio de la fuerza', '28 días', `<div class="st">${G.map(g => `<div><div class="row sp nw" style="margin-bottom:5px"><span>${g.n} <small class="mut">${g.d}</small></span><b>${num(g.v)}</b></div><div class="bar"><i style="width:${g.v / mx * 100}%;background:var(--q2)"></i></div></div>`).join('')}</div>${X.tot >= 20 && p / X.tot < .2 ? `<p>${p ? `Solo ${nser(p)} de pierna de ${num(X.tot)}` : `Ninguna serie de pierna de ${num(X.tot)}`}. Con una carrera por delante, es lo primero que conviene subir.</p>` : ''}`);
}

/* ---------- Carrera: cuenta atrás, semanas que quedan y última salida ---------- */
function carrera() {
  const t = today(), P = S.meta.plan; if (P?.date >= t) return {n: RACE[P.km] || 'Carrera', d: P.date, g: goals().find(g => /deporte|salud/i.test(g.amb || ''))};
  return goals().filter(g => !g.done).flatMap(g => g.steps.filter(s => !s.ok && s.due >= t && /^(marat|media mar|carrera|10 ?k)/.test(llano(s.t))).map(s => ({n: s.t, d: s.due, g}))).sort((a, b) => a.d.localeCompare(b.d))[0] || null;
}
function caminoCard() {
  const c = carrera(), t = today(), m = mon(t); if (!c) return '';
  const P = S.meta.plan, W = []; for (let x = m; x <= c.d && W.length < 30; x = add(x, 7)) W.push(x);
  const pk = x => (P?.weeks.find(w => w.m === x)?.s || []).reduce((a, s) => a + (s.km || 0), 0), fase = x => P?.weeks.find(w => w.m === x)?.f || '', H = (c.g?.steps || []).filter(s => !s.ok && s.due >= t && s.due < c.d), mx = Math.max(10, ...W.map(x => Math.max(pk(x), kmWeek(x))));
  return `<section class="card cam"><header><h2>${esc(c.n)}</h2><span>${cap(DL[dow(c.d)])} ${fd(c.d)}</span></header><div class="k0 xl">${diff(c.d, t)} <small>días, ${plural(W.length, 'semana', 'semanas')} contando esta</small></div><div class="sw0" style="--n:${W.length}">${W.map((x, i) => { const r = kmWeek(x), p = pk(x), h = H.some(s => mon(s.due) === x), z = i === W.length - 1; return `<div class="${i ? '' : 't0'} ${z ? 'fin' : ''}" title="${esc(`Semana del ${fd(x)}${p ? `: ${num(p)} km previstos` : ''}${r ? `, ${num(r)} hechos` : ''}`)}"><span>${p ? `<u style="height:${p / mx * 100}%"></u>` : ''}${r ? `<i style="height:${r / mx * 100}%"></i>` : ''}${h ? '<em></em>' : ''}</span><small>${D(x).getDate()}<br>${ML[D(x).getMonth()].slice(0, 3)}</small>${fase(x) ? `<small class="fs">${esc(fase(x))}</small>` : ''}</div>`; }).join('')}</div>${H.length ? `<ul class="li">${H.map(s => `<li><i class="pt"></i><span class="tx">${esc(s.t)}<small>${fd(s.due)}, ${days(diff(s.due, t))}</small></span></li>`).join('')}</ul>` : ''}${P ? '' : '<p class="mut sm">Las semanas se rellenarán con los kilómetros del plan cuando lo preparemos, y con lo que vayas corriendo.</p>'}</section>`;
}
function ultimaCard() {
  const R = acts().filter(a => isRun(a.k) && a.d > .5), a = R[0]; if (!a) return '';
  const t = a.t.slice(0, 10), pr = R.slice(1).filter(x => x.t.slice(0, 10) > add(t, -90)), rit = l => l.reduce((s, x) => s + x.s, 0) / l.reduce((s, x) => s + x.d, 0), hr = pr.filter(x => x.hr), mh = hr.length ? hr.reduce((s, x) => s + x.hr, 0) / hr.length : 0, p = a.s / a.d, dif = pr.length > 2 ? Math.round(p - rit(pr)) : null, tx = [];
  if (dif != null) tx.push(Math.abs(dif) < 5 ? 'Al ritmo de tu media de 90 días.' : `${Math.abs(dif) < 60 ? `${Math.abs(dif)} segundos` : `${pace(Math.abs(dif))} minutos`} por km más ${dif < 0 ? 'rápida' : 'lenta'} que tu media de 90 días (${pace(rit(pr))}).`);
  if (a.hr && mh) tx.push(Math.abs(a.hr - mh) < 4 ? 'Pulso como siempre.' : `${Math.round(Math.abs(a.hr - mh))} pulsaciones por ${a.hr > mh ? 'encima' : 'debajo'} de lo habitual.`);
  const z = a.z ? a.z.reduce((s, x) => s + x, 0) : 0, alta = z ? (a.z[3] + a.z[4]) / z : 0; if (alta > .5) tx.push(`El ${num(alta * 100, 0)} % fue en zonas 4 y 5: duro para un rodaje.`);
  return card('Tu última carrera', `${fd(t)}, ${days(diff(t, today()))}`, `<div class="facts"><div><b>${num(a.d, 2)}</b><span>km en ${durac(a.s)}</span></div><div><b>${pace(p)}</b><span>min por km</span></div>${a.hr ? `<div><b>${a.hr}</b><span>ppm de media</span></div>` : ''}${a.cad ? `<div><b>${a.cad}</b><span>pasos por minuto</span></div>` : ''}</div>${tx.length ? `<p>${tx.join(' ')}</p>` : ''}${z ? zones(a.z) : ''}<button class="btn" data-a="act" data-v="${a.id}" style="justify-self:start">Ver entera</button>`);
}

/* ---------- La página ---------- */
function viewEntreno() {
  const t = today(), m0 = mon(t), A = acts();
  if (!A.length && window.ARC_WEB) return head('Entrenos', 'Conecta Garmin y verás aquí cada entreno, tus pasos y tu carga.', '<button class="btn p" data-a="tab" data-v="conectores">Conectar</button>') + extra('entrenos');
  if (!S.meta.strava && !window.ARC_WEB) return head('Entrenos', 'Conecta Strava y aquí verás los kilómetros de cada semana, tu carga y tu tirada más larga. Con eso calculo un plan desde donde estás hoy.') + `<button class="btn p" data-a="strava" ${stravaState === 'load' ? 'disabled' : ''}>${stravaState === 'load' ? 'Conectando…' : 'Conectar Strava'}</button>`;
  const bar = window.ARC_WEB ? `<p class="mut sm">${[S.meta.garmin && `Garmin, leído ${when(S.meta.garmin.at)}`, S.meta.strava && `Strava, copiado ${when(S.meta.strava.at)}`].filter(Boolean).join('. ')}</p>` : `<div class="row sp"><p class="mut sm">${stravaState === 'load' ? 'Leyendo Strava…' : S.meta.strava ? `Datos de Strava${S.syncAt ? `, leídos a las ${pad(S.syncAt.getHours())}:${pad(S.syncAt.getMinutes())}` : ''}` : ''}</p>${S.meta.strava ? `<button class="btn" data-a="strava" ${stravaState === 'load' ? 'disabled' : ''}>Actualizar</button>` : ''}</div>`;
  const c = carrera(), n = entrenosDe(m0).length, u = A.find(cuenta), ud = u && diff(u.t.slice(0, 10), t), T = ['resumen', 'fuerza', 'carrera'], et = T.includes(S.et) ? S.et : 'resumen';
  const tit = c ? `Quedan ${diff(c.d, t)} días para la carrera` : n ? `${plural(n, 'entreno', 'entrenos')} esta semana` : 'Tu semana empieza en cero';
  const sub = `Esta semana llevas ${n} de 3 entrenos${n >= 3 ? ', objetivo cumplido' : ''}.${u ? ` El último fue ${ud === 0 ? 'hoy' : ud === -1 ? 'ayer' : `el ${DL[dow(u.t.slice(0, 10))]} ${fd(u.t.slice(0, 10))}, ${days(ud)}`}: ${TN[TIPO(u.k)].toLowerCase()}, ${durac(u.s)}.` : ''}`;
  const V = {resumen: () => `<div class="duo"><div>${llegasCard()}${mesCard()}</div><div>${tocaCard()}${semanasCard()}${repartoCard()}</div></div>${moveSec()}<section class="sec"><h2>Últimos entrenos</h2><ul class="li">${A.slice(0, 10).map(a => `<li><i class="pt c-${TIPO(a.k)}"></i><button class="tx" data-a="act" data-v="${a.id}">${esc(a.n)}<small>${actTxt(a)}</small></button><b title="Esfuerzo relativo">${a.e || ''}</b></li>`).join('')}</ul><p class="mut sm">El número es el esfuerzo relativo de cada sesión.</p></section>`,
    fuerza: () => `${musCard()}<div class="duo mt"><div>${marcasCard()}</div><div>${gruposCard()}${volumenCard()}</div></div>`, carrera: () => viewCarrera()};
  return head(tit, sub) + `<div class="chips et" role="group" aria-label="Partes de Entrenos">${T.map(k => `<button class="chip" data-a="et" data-v="${k}" aria-pressed="${et === k}">${cap(k)}</button>`).join('')}</div>${V[et]()}${extra('entrenos')}<div style="margin-top:24px">${bar}</div>`;
}
function viewCarrera() {
  const t = today(), m0 = mon(t), P = S.meta.plan, A = acts();
  const first = P ? (P.weeks[0].m < add(m0, -21) ? P.weeks[0].m : add(m0, -21)) : add(m0, -77), end = P ? P.weeks[P.weeks.length - 1].m : m0, W = []; for (let m = first; m <= end; m = add(m, 7)) W.push(m);
  const pk = m => (P?.weeks.find(w => w.m === m)?.s || []).reduce((a, s) => a + (s.km || 0), 0), mx = Math.max(10, ...W.map(m => Math.max(pk(m), kmWeek(m)))), H = v => v / mx * 140;
  const avg = [1,2,3,4].reduce((a, i) => a + kmWeek(add(m0, -7 * i)), 0) / 4, now = kmWeek(m0), eff = n => A.filter(a => a.t.slice(0, 10) > add(t, -n)).reduce((s, a) => s + a.e, 0), ac = eff(7), ch = eff(28) / 4, zz = A.filter(x => x.z && isRun(x.k) && x.t.slice(0, 10) > add(t, -28)).reduce((s, x) => s.map((v, i) => v + x.z[i]), [0,0,0,0,0]);
  const km = card('Kilómetros por semana', '', `<div class="vb" style="height:190px" role="img" aria-label="Kilómetros corridos por semana">${W.map((m, i) => { const r = kmWeek(m), p = pk(m); return `<div class="${m === m0 ? 'n' : ''}" title="${fd(m)}: ${num(r)} km${p ? ` de ${num(p)}` : ''}">${p ? `<u style="height:${H(p)}px"></u>` : ''}${r && (W.length < 14 || m === m0) ? `<em>${num(r, 0)}</em>` : ''}<i style="height:${H(r)}px;${r ? '' : 'visibility:hidden'}"></i><span>${i % Math.ceil(W.length / 4) === 0 && i < W.length - 2 || i === W.length - 1 ? fd(m) : ''}</span></div>`; }).join('')}</div>${P ? '<p class="mut sm">Barra llena: lo que has corrido. Línea discontinua: tu plan.</p>' : ''}<div class="facts"><div><b>${num(now)} km</b><span>esta semana</span></div><div><b>${num(avg)} km</b><span>media de las 4 semanas anteriores</span></div><div><b>${num(longest())} km</b><span>tirada más larga en 28 días</span></div></div>`);
  const plan = P ? `<section class="sec"><div class="row sp"><h2>${RACE[P.km] || 'Plan'} ${days(diff(P.date, t))}</h2><button class="btn" data-a="plan">Rehacer el plan</button></div>${P.nota ? `<p>${esc(P.nota)}</p>` : P.top ? `<p>${P.km > 40 && P.top < 26 ? `Saliendo de donde estás, la tirada más larga del plan es de ${num(P.top)} km. Suele recomendarse llegar a 28–32, así que sirve para terminar, no para buscar marca.` : `La tirada más larga del plan es de ${num(P.top)} km.`}</p>` : ''}<ul class="li">${(() => { const w = P.weeks.find(w => w.m >= m0) || P.weeks[0]; return planWeek(w.m).map(s => `<li>${ck('sok', s.key, s.ok, s.n, !!s.act)}<button class="tx" data-a="sess" data-v="${s.key}">${esc(s.n)}<small>${cap(DL[dow(s.date)])} ${fd(s.date)}${s.km ? ' · ' + num(s.km) + ' km' : s.k === 'gym' ? ' · fuerza' : ''}</small></button></li>`).join(''); })()}</ul></section>` : '';
  return `${caminoCard()}<div class="duo mt"><div>${km}${zz.some(Boolean) ? card('Zonas de pulso al correr', '28 días', zones(zz)) : ''}</div><div>${ultimaCard()}</div></div>${plan}
  <section class="sec"><h2>Forma y fatiga</h2><svg class="ln" id="load" role="img" aria-label="Evolución de forma y fatiga"></svg><p class="mut sm">Estimación propia a partir del esfuerzo de cada entreno: media de 42 días para la forma y de 7 para la fatiga.</p>
  <div class="facts"><div><b>${ac}</b><span>esfuerzo relativo en 7 días</span></div><div><b>${num(ch, 0)}</b><span>media semanal en 28 días</span></div><div><b>${ch ? num(ac / ch, 2) : '—'}</b><span>${!ch ? 'relación de carga' : ac / ch > 1.5 ? 'relación de carga: subida brusca' : ac / ch < .8 ? 'relación de carga: baja' : 'relación de carga: estable'}</span></div></div></section>
  ${P ? '' : '<p class="mut sm mt">¿No quieres esperar al plan? Arc puede <button class="lk" data-a="plan">calcular uno sencillo</button> con lo que has corrido.</p>'}`;
}

/* ---------- La pieza del General ---------- */
function entrenoTile() {
  if (!acts().length) return tile('entrenos', '', `${big('Conectar')}<p>Lee tus entrenos de Garmin</p>`);
  const t = today(), m = mon(t), l = entrenosDe(m), X = series(28), e = llegas(), c = carrera(), s = proxima();
  return tile('entrenos', 'w ent', `<div class="en"><div class="st" style="gap:12px"><div class="k">${l.length} <small>de 3 esta semana</small></div><div class="ds">${[0,1,2,3,4,5,6].map(i => { const d = add(m, i), a = l.filter(x => x.t.startsWith(d)); return `<span class="${d === t ? 't0' : ''}"><i class="${a[0] ? 'c-' + TIPO(a[0].k) : ''}"></i>${DS[i][0]}</span>`; }).join('')}</div>${e ? `<p><i class="s${e.g} pt"></i><b>${e.t}</b></p>` : ''}<p>${s ? `${cap(days(diff(s.date, t)))}: ${esc(s.n)}` : `${num(kmWeek(m))} km corridos`}${c ? `<br>${diff(c.d, t)} días para la carrera` : ''}</p></div><div class="mn">${cuerpo(X, 28)}<p>28 días, fuerza</p></div></div>`);
}

/* ---------- Hábitos de la semana: una fila por hábito; casi todo se marca solo ---------- */
function habTile() {
  const t = today(), m = mon(t), ds = [0,1,2,3,4,5,6].map(i => add(m, i)), G = goals().filter(g => !g.done), hay = re => G.some(g => re.test(llano(g.amb || g.name))), mes = +t.slice(5, 7), sup = bd('cuerpo', 'supl'), ns = sup.items?.length || 0, R = [];
  const mano = (id, n, k) => ({n, k, id, f: d => day(d).h?.[id] ? 1 : 0});
  R.push({n: 'Entrenar', k: 3, go: 'entrenos', f: d => actsOn(d).some(cuenta) ? 1 : 0});
  if (S.ra || ds.some(d => day(d).read)) R.push({n: 'Leer 10 páginas', k: 7, go: 'lectura', f: d => Math.min(1, pagesOn(d) / 10)});
  if (hay(/ingles/)) R.push(mano('ingles', 'Inglés, 20 min', 3));
  if (hay(/estudios/) && mes >= 2 && mes <= 5) R.push(mano('tfg', 'TFG, 45 min', 3));
  if (S.meta.garmin || S.meta.intervals) R.push({n: 'Dormir 7 h', k: 7, go: 'cuerpo', f: d => { const h = slept(d); return h ? h >= 7 ? 1 : h >= 6 ? .5 : 0 : 0; }});
  if (ns) R.push({n: 'Suplementos', k: 7, go: 'cuerpo', f: d => sup.items.filter(x => sup.on?.[d]?.[x.id]).length / ns});
  habits().forEach(h => R.push(h.auto ? {n: h.name, k: h.n, go: 'hoy', f: d => marked(h, d) ? 1 : 0} : mano(h.id, h.name, h.n)));
  const rows = R.map(r => { const v = ds.map(d => d > t ? 0 : r.f(d)), n = v.filter(x => x === 1).length; return `<div class="hr0"><${r.go ? `button data-a="tab" data-v="${r.go}"` : 'span'} class="hn">${esc(r.n)}</${r.go ? 'button' : 'span'}>${ds.map((d, i) => { const c = `${v[i] === 1 ? 'on' : v[i] ? 'me' : ''} ${d === t ? 'hy' : ''} ${d > t ? 'fu' : ''}`; return r.id && d <= t ? `<button data-a="hd" data-v="${r.id}|${d}" aria-pressed="${v[i] === 1}" aria-label="${esc(r.n)}, ${DL[i]}" class="${c}"><i></i></button>` : `<span class="${c}" title="${esc(`${r.n}, ${DL[i]}`)}"><i></i></span>`; }).join('')}<b class="${n >= r.k ? 'up' : ''}">${n}/${r.k}</b></div>`; }).join('');
  return `<section class="t c8 ht" data-t="hoy"><div class="tt">Hábitos de la semana</div><div class="hg"><div class="hr0 hh" aria-hidden="true"><span></span>${ds.map((d, i) => `<span class="${d === t ? 'hy' : ''}">${DS[i][0]}</span>`).join('')}<b></b></div>${rows}</div><p>Los redondos los marcas tú tocando el día. El resto se rellena solo; a medias, si te has quedado cerca.</p></section>`;
}
