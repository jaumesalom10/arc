'use strict';
/* ---------- Plan: la temporada entera, semana a semana, con sus fechas clave y sus ritmos ---------- */
const planMin = s => s.min || (s.k === 'run' ? Math.round((s.km || 5) * 6.4) : 50);
const FASE = {vuelta: 'Volver a coger el ritmo, sin prisa.', carga: 'Sube un poco el trabajo.', baja: 'Bajas para asimilar lo anterior.', pico: 'La semana más dura del plan.', carrera: 'Llegar fresco. Lo importante es el día.', recuperar: 'Descansar para poder volver a subir.'};
const faseTipo = f => { f = llano(f || ''); return /baja|recuper|vuelta|descarg|suave|afin/.test(f) ? 'fb' : /pico|carrera/.test(f) ? 'fp' : 'fa'; };
const tw = () => { const P = S.meta.plan, m = S.tw && P.weeks.some(w => w.m === S.tw) ? S.tw : mon(today()); return P.weeks.some(w => w.m === m) ? m : m < P.weeks[0].m ? P.weeks[0].m : P.weeks.at(-1).m; };
/* Fechas clave: carreras y pruebas del plan, y los controles de los objetivos que caen dentro. */
function claves() {
  const P = S.meta.plan, t = today(), fin = add(P.weeks.at(-1).m, 6), l = [];
  P.weeks.forEach(w => planWeek(w.m).forEach(s => { if (s.race || /a tope|test/i.test(s.n)) l.push({d: s.date, t: s.n, key: s.key, ok: s.ok, r: s.race}); }));
  goals().filter(g => !g.done && /deporte|salud/i.test(g.amb || '')).forEach(g => g.steps.forEach(s => { if (!s.ok && s.due && s.due >= P.weeks[0].m && s.due <= fin && !l.some(x => x.d === s.due)) l.push({d: s.due, t: s.t}); }));
  return l.filter(x => x.d >= t).sort((a, b) => a.d.localeCompare(b.d));
}
function temporadaCard() {
  const P = S.meta.plan, sel = tw(), m0 = mon(today()), K = claves(), sum = (l, k, ok) => l.filter(s => (s.k === 'run') === (k === 'run') && (!ok || s.ok)).reduce((a, s) => a + planMin(s), 0);
  const W = P.weeks.map((w, i) => { const l = planWeek(w.m); return {m: w.m, f: w.f, i, run: sum(l, 'run'), gym: sum(l, 'gym'), R: sum(l, 'run', 1), G: sum(l, 'gym', 1), k: K.filter(x => mon(x.d) === w.m)}; }), mx = Math.max(60, ...W.map(w => w.run + w.gym)), ahora = W.findIndex(w => w.m === m0);
  const seg = (k, v, ok) => v ? `<i class="c-${k}" style="height:${v / mx * 100}%"><u style="height:${ok / v * 100}%"></u></i>` : '';
  const bars = W.map(w => `<button data-a="tw" data-v="${w.m}" class="${w.m === m0 ? 't0' : ''} ${w.m < m0 ? 'pa' : ''}" aria-pressed="${w.m === sel}" aria-label="${esc(`Semana ${w.i + 1}, del ${fd(w.m)}${w.f ? ', ' + w.f : ''}: ${durac((w.run + w.gym) * 60)}${w.k.length ? '. ' + w.k.map(x => x.t).join(', ') : ''}`)}"><span>${w.k.length ? `<b class="${w.k.some(x => x.r) ? 'ra' : ''}"></b>` : ''}${seg('run', w.run, w.R)}${seg('gym', w.gym, w.G)}</span><em class="${faseTipo(w.f)}"></em></button>`).join('');
  const mes = W.map((w, i) => { const x = D(add(w.m, 3)).getMonth(); return `<small>${!i || D(add(W[i - 1].m, 3)).getMonth() !== x ? ML[x].slice(0, 3) : ''}</small>`; }).join('');
  return `<section class="card"><header><h2>Tu temporada</h2><span>${fd(P.weeks[0].m)} a ${fd(add(P.weeks.at(-1).m, 6))}</span></header><div class="k0">${ahora < 0 ? plural(W.length, 'semana', 'semanas') : `Semana ${ahora + 1} <small>de ${W.length}</small>`}</div><div class="tp" style="--n:${W.length}">${bars}${mes}</div><div class="row lgd"><span><i class="c-run"></i>Carrera</span><span><i class="c-gym"></i>Fuerza</span><span><i class="ln0 fa"></i>carga</span><span><i class="ln0 fp"></i>pico o carrera</span><span><i class="ln0 fb"></i>descarga</span><span><i class="pt"></i>fecha clave</span></div><p class="mut sm">La altura son los minutos previstos. Lo hecho se rellena del todo. Toca una semana para verla.</p></section>`;
}
function semanaCard() {
  const P = S.meta.plan, m = tw(), i = P.weeks.findIndex(w => w.m === m), w = P.weeks[i], l = planWeek(m).sort((a, b) => a.date.localeCompare(b.date)), run = l.filter(s => s.k === 'run'), gym = l.filter(s => s.k !== 'run'), km = run.reduce((a, s) => a + (s.km || 0), 0), min = l.reduce((a, s) => a + planMin(s), 0), ok = l.filter(s => s.ok).length, go = (d, t) => { const x = P.weeks[i + d]; return `<button class="btn" data-a="tw" data-v="${x ? x.m : ''}" aria-label="Semana ${t}" ${x ? '' : 'disabled'}>${d < 0 ? '←' : '→'}</button>`; };
  return `<section class="card"><div class="row sp nw"><div><h2>${m === mon(today()) ? 'Esta semana' : `Semana ${i + 1}`}${w.f ? `, ${esc(w.f.toLowerCase())}` : ''}</h2><p class="mut sm">${fd(m)} a ${fd(add(m, 6))}</p></div><div class="row nw">${go(-1, 'anterior')}${go(1, 'siguiente')}</div></div>${FASE[llano(w.f || '')] ? `<p>${FASE[llano(w.f)]}</p>` : ''}<div class="facts f3"><div><b>${num(km)} km</b><span>${plural(run.length, 'carrera', 'carreras')}</span></div><div><b>${gym.length}</b><span>de fuerza</span></div><div><b>${durac(min * 60)}</b><span>en total, ${ok} de ${l.length} hechas</span></div></div><ul class="li">${l.map(s => `<li>${ck('sok', s.key, s.ok, s.n, !!s.act)}<button class="tx" data-a="sess" data-v="${s.key}">${esc(s.n)}<small>${[cap(DL[dow(s.date)]) + ' ' + fd(s.date), s.km && num(s.km) + ' km', s.min && durac(s.min * 60)].filter(Boolean).join(' · ')}</small></button></li>`).join('')}</ul></section>`;
}
function clavesCard() {
  const K = claves(); if (!K.length) return '';
  return card('Fechas clave', '', `<ul class="li fk">${K.slice(0, 6).map(x => `<li><b>${diff(x.d, today())}<small>${diff(x.d, today()) === 1 ? 'día' : 'días'}</small></b>${x.key ? `<button class="tx" data-a="sess" data-v="${x.key}">` : '<span class="tx">'}${esc(x.t)}<small>${cap(DL[dow(x.d)])} ${fd(x.d)}</small>${x.key ? '</button>' : '</span>'}</li>`).join('')}</ul>`);
}
/* Ritmos: salen de lo escrito en cada sesión del plan («De 6:15 a 6:45 por km», «140-155 ppm»). */
function ritmos() {
  const o = {}, sg = x => +x.split(':')[0] * 60 + +x.split(':')[1];
  (S.meta.plan?.weeks || []).forEach(w => w.s.forEach(s => { if (s.k !== 'run' || s.race) return; for (const [a, b] of s.b || []) { const t = `${a} ${b || ''}`, r = t.match(/(\d:\d\d) a (\d:\d\d) por km/), p = t.match(/(\d{3}) ?[-–a] ?(\d{3}) ppm/); if (!r || !p) continue; const k = r[1] + r[2] + p[1], x = o[k] = o[k] || {a: sg(r[1]), b: sg(r[2]), p: +p[1], q: +p[2], n: {}, c: 0, z: (t.match(/zona (\d)/i) || [])[1]}; x.n[s.n] = (x.n[s.n] || 0) + 1; x.c++; return; } }));
  const l = Object.values(o).map(x => ({...x, n: Object.entries(x.n).sort((a, b) => b[1] - a[1])[0][0]})).sort((a, b) => b.c - a.c), v = []; l.forEach(x => { if (!v.some(y => y.n === x.n)) v.push(x); }); return v.slice(0, 5).sort((a, b) => b.a + b.b - a.a - a.b);
}
function ritmosCard() {
  const R = ritmos(); if (!R.length) return ''; const lo = Math.min(...R.map(r => r.a)) - 15, hi = Math.max(...R.map(r => r.b)) + 15, x = v => (hi - v) / (hi - lo) * 100, z = S.meta.ritmo?.z?.f, s = z && R.find(r => r.z && z[r.z] && (Math.abs(z[r.z - 1] - r.p) > 3 || Math.abs(z[r.z] - 1 - r.q) > 3));
  return card('Ritmos de tu plan', 'min por km', `<div class="rz">${R.map(r => `<div><span>${esc(r.n)}</span><b>${pace(r.a)} a ${pace(r.b)}</b><em><i style="left:${x(r.b)}%;width:${x(r.a) - x(r.b)}%"></i></em><small>${r.p} a ${r.q} ppm</small></div>`).join('')}</div><p class="mut sm">Más a la derecha, más rápido. Si el ritmo y el pulso no cuadran, manda el pulso.${s ? ` Tu reloj llama zona ${s.z} a ${z[s.z - 1]}-${z[s.z] - 1} ppm, y el plan pide ${s.p}-${s.q}: fíate de los números.` : ''}</p>`);
}
/* Preparación: lo corrido en 70 días contra lo que el plan entero tendrá hecho al llegar a la carrera. Dos tercios, los kilómetros; un tercio, las tres tiradas más largas. */
function prepa() {
  const P = S.meta.plan, t = today(); if (!P?.date || P.date < t || !(P.km >= 15) || !P.weeks?.length) return null;
  const L = P.weeks.flatMap(w => w.s.map((s, i) => ({k: s.k, km: +s.km || 0, d: P.mv?.[w.m + '-' + i] || add(w.m, s.d)}))).filter(s => s.k === 'run' && s.km && s.d < P.date), R = acts().filter(a => isRun(a.k) && a.d > 0).map(a => ({km: a.d, d: a.t.slice(0, 10)}));
  const mide = (l, d) => { const x = l.filter(s => s.d <= d && s.d > add(d, -70)).map(s => s.km).sort((a, b) => b - a), top = x.slice(0, 3); return {km: x.reduce((a, b) => a + b, 0), top, lg: top.reduce((a, b) => a + b, 0)}; };
  const F = mide(L, P.date), ini = P.weeks[0].m; if (!F.km) return null;
  const nota = x => 100 * (2 / 3 * Math.min(1, x.km / F.km) + 1 / 3 * Math.min(1, x.lg / F.lg)), pide = d => nota(mide([...R.filter(s => s.d < ini), ...L.filter(s => s.d < d)], d));
  const xs = []; for (let d = add(ini < t ? ini : t, -14); d <= P.date; d = add(d, 1)) xs.push(d); const yo = mide(R, t);
  return {P, F, ini, yo, v: nota(yo), e: pide(t), xs, plan: xs.map(pide), real: xs.map(d => d <= t ? nota(mide(R, d)) : null)};
}
function prepaCard() {
  const p = prepa(); if (!p) return ''; const t = today(), n = x => num(x, 0), dif = Math.round(p.v) - Math.round(p.e), fk = p.yo.km / p.F.km < p.yo.lg / p.F.lg, km = p.yo.km, kms = l => l.length ? l.map(n).join(', ').replace(/, ([^,]*)$/, ' y $1') : '0';
  const txt = t <= p.ini ? `El plan empieza el ${fd(p.ini)}. Este es tu punto de partida.` : dif >= -4 ? (dif > 4 ? `Vas ${dif} puntos por encima de lo que el plan pide hoy.` : 'Vas como el plan pide hoy.') : `Vas ${-dif} puntos por debajo de lo que el plan pide hoy. Lo que más falta ${fk ? 'son kilómetros' : 'es una tirada larga'}.`;
  return `<section class="card mt"><header><h2>Tu preparación</h2><span>para ${esc((RACE[p.P.km] || 'la carrera').toLowerCase())}, ${fd(p.P.date)}</span></header><div class="k0 xl">${n(p.v)} % <small>el plan pide ${n(p.e)} %</small></div><p>${txt}</p>${leyenda([['q-a', 'Tú'], ['q-c', 'El plan']])}${graf('prepa', {xs: p.xs, s: [{n: 'Tú', v: p.real, c: 'q-a'}, {n: 'El plan', v: p.plan, c: 'q-c'}], fy: x => n(x) + ' %', h: 150, min: 0, max: 100, hoy: p.xs.indexOf(t), marca: [[p.xs.indexOf(t), 'hoy']], lab: 'Tu preparación y la que pide el plan'})}
  <div class="facts"><div><b>${n(km)} km</b><span>en 10 semanas, de ${n(p.F.km)} que tendrás con el plan hecho</span></div><div><b>${kms(p.yo.top)} km</b><span>tus tres más largas, el plan llega a ${kms(p.F.top)}</span></div></div><p class="mut sm">Dos tercios son los kilómetros y un tercio las tiradas largas. El 100 % es llegar con el plan completo. No predice el tiempo ni cuenta el sueño o las molestias.</p></section>`;
}
function viewPlan() {
  const P = S.meta.plan; if (!P) return `<section class="card"><h2>Sin plan cargado</h2><p>Lo preparamos juntos en el chat y aparece aquí, semana a semana. Si no quieres esperar, Arc puede calcular uno sencillo con lo que has corrido.</p><div><button class="btn" data-a="plan">Calcular uno sencillo</button></div></section>`;
  return `${temporadaCard()}${prepaCard()}<div class="duo mt"><div>${semanaCard()}${P.nota ? card('Cómo seguirlo', '', `<p>${esc(P.nota)}</p>`) : ''}</div><div>${clavesCard()}${ritmosCard()}${escapeCard()}</div></div><p class="mut sm mt">¿Cambia algo? Pídelo en el chat, o <button class="lk" data-a="plan">rehazlo en Arc</button>.</p>`;
}

/* ---------- La última vez: qué registró Garmin en el mismo ejercicio ---------- */
const VEZ = [[/^press banca$/, /^(barbell |wide grip barbell )?bench press$/], [/^press banca con manc/, /^dumbbell bench press$/], [/^press inclinado$/, /^incline barbell bench press$/], [/^press inclinado con manc/, /^incline dumbbell bench press$/], [/^press cerrado/, /close grip.*bench press/], [/^press de hombro$/, /^(barbell )?shoulder press$|^military press$/], [/^press militar/, /^military press$/], [/^remo sentado/, /^seated cable row$/], [/^remo (a una mano|con mancuerna)/, /^(single|one) arm .*row$/], [/^remo con apoyo/, /^chest supported dumbbell row$/],
  [/^jalon/, /lat pulldown$/], [/^sentadilla$/, /^(barbell back |weighted |barbell siff )?squat$/], [/^sentadilla bulgara/, /split squat$/], [/^prensa/, /^leg press$/], [/^peso muerto rumano/, /^romanian deadlift$/], [/^zancadas$/, /lunge$/], [/^hip thrust/, /hip thrust/], [/^curl femoral/, /leg curl$/], [/^extension de cuadriceps/, /leg extension/], [/^gemelo de pie/, /^(weighted standing )?calf raise$/], [/^gemelo sentado/, /seated calf raise$/],
  [/^elevaciones laterales$/, /^(dumbbell )?lateral raise$/], [/^elevaciones laterales en polea/, /cable lateral raise/], [/^face pull/, /^face pull/], [/^pajaros/, /reverse fl/], [/^aperturas/, /cable.*fl(y|ye)$/], [/^triceps en polea/, /^triceps pressdown$/], [/^triceps por encima/, /triceps extension$/], [/^curl martillo/, /hammer curl$/], [/^curl inclinado/, /incline dumbbell biceps curl$/], [/^curl con barra/, /^(barbell biceps )?curl$/], [/^crunch en polea/, /cable crunch$/], [/^press pallof/, /cable core press$/]];
function ultimaVez(n, antes = add(today(), 1)) {
  const re = VEZ.find(([p]) => p.test(llano(n)))?.[1]; if (!re) return null;
  for (const a of acts()) { const d = a.t.slice(0, 10); if (d >= antes) continue; const x = (a.ej || []).filter(e => re.test(e.c) && e.s && e.w).sort((p, q) => q.w - p.w)[0]; if (x) return {d, w: x.w, s: x.s, r: x.r ? Math.round(x.r / x.s) : 0}; } return null;
}
const vezTxt = v => `La última vez: ${num(v.w)}\u00a0kg, ${v.s}${v.r ? `\u00a0×\u00a0${v.r}` : ' series'} (${fd(v.d)})`;
function proximaFuerza() {
  const t = today(), m = mon(t), s = [0, 7, 14].flatMap(i => planWeek(add(m, i))).filter(s => s.k !== 'run' && !s.ok && s.date >= t).sort((a, b) => a.date.localeCompare(b.date))[0]; if (!s) return '';
  return card('Próxima de fuerza', cap(days(diff(s.date, t))), `<div><div class="k0">${esc(s.n)}</div><p class="mut">${[cap(DL[dow(s.date)]) + ' ' + fd(s.date), s.min && durac(s.min * 60)].filter(Boolean).join(' · ')}</p></div>${bloques(s)}<div class="row"><button class="btn" data-a="sess" data-v="${s.key}">Ver o mover</button></div>`);
}
/* Fuerza máxima estimada (fórmula de Epley): lo mejor de cada mes, para que una sesión floja o mal registrada no la mueva. */
const BASE = [['Press banca', /^(barbell |wide grip barbell )?bench press$/], ['Sentadilla', /^(barbell back |weighted |barbell siff )?squat$/], ['Peso muerto', /^(barbell |romanian )?deadlift$/], ['Press de hombro', /^(barbell )?shoulder press$|^military press$/], ['Jalón al pecho', /lat pulldown$/], ['Remo en polea', /^seated cable row$/]];
function maximos() {
  return BASE.map(([n, re]) => { const o = {}; acts().forEach(a => (a.ej || []).forEach(x => { if (!re.test(x.c) || !x.w || !x.s || !x.r) return; const r = x.r / x.s; if (r > 15) return; const k = a.t.slice(0, 7), v = x.w * (1 + r / 30); if (!o[k] || v > o[k].v) o[k] = {k, v, w: x.w, r: Math.round(r)}; })); return {n, l: Object.values(o).sort((a, b) => a.k.localeCompare(b.k))}; }).filter(x => x.l.length >= 2);
}
function maximosCard() {
  const L = maximos(); if (!L.length) return '';
  return card('Fuerza máxima estimada', 'lo mejor de cada mes', `<ul class="li mk">${L.map(({n, l}) => { const u = l.at(-1), b = l.reduce((a, x) => x.v > a.v ? x : a), ML3 = k => ML[+k.slice(5) - 1].toLowerCase(); return `<li><span class="tx">${n}<small>${cap(ML3(u.k))}: ${num(u.w)}\u00a0kg × ${u.r}${b === u ? '. Tu mejor mes' : `. Mejor mes: ${ML3(b.k)}, ${num(b.v, 0)}\u00a0kg`}</small></span>${chispa(l.map(x => ({w: x.v})))}<span class="pk"><b>${num(u.v, 0)} kg</b></span></li>`; }).join('')}</ul><p class="mut sm">El peso que podrías levantar una sola vez, calculado con tu peso y tus repeticiones. Es una estimación: sirve para ver si subes, no para probarlo.</p>`);
}
