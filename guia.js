'use strict';
/* ---------- Guía: tareas unidas a objetivos, mínimos que se marcan solos, si el día te cabe, cierre de la noche,
   vuelta tras un parón, camino del dinero y resumen del mes ---------- */
const hTxt = m => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + pad(m % 60) : ''}`; };
const hAt = m => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
const areaDe = g => llano(g.amb || g.name || '');

/* ---- Cada tarea, con su objetivo. Si no se ha elegido, se deduce de las palabras ---- */
const PISTA = [[/ingresos/, /\bfbib\b|\bentrenador\b/], [/salud|deporte/, /\b(correr|rodaje|entrenar|entrenos?|gimnasio|gym|maraton)\b/], [/estudios/, /\b(tfg|examen|examenes|asignatura)\b/], [/master/, /\bmaster(es)?\b/], [/ingles/, /\bingles\b|\bb2\b/], [/dinero/, /\b(presupuesto|ahorrar|ahorro|invertir|inversion|inversiones)\b/], [/lectura/, /\b(leer|libros?)\b/]];
function metaDe(t) {
  if (t.goal === '') return null; if (t.goal) return S.goals[t.goal] ? {id: t.goal, ...S.goals[t.goal]} : null;
  const x = llano(t.text || ''), p = PISTA.find(q => q[1].test(x)); return p && goals().find(g => !g.done && p[0].test(areaDe(g))) || null;
}
const deMeta = id => Object.entries(S.tasks).map(([k, t]) => ({id: k, ...t})).filter(t => metaDe(t)?.id === id);
// El TFG solo cuenta de febrero a mayo; el dinero, el despertar y lo mensual tienen su propio camino.
const parada = (g, d) => !!g.desp || !!g.mes || /dinero/.test(areaDe(g)) || (/estudios/.test(areaDe(g)) && !(+d.slice(5, 7) >= 2 && +d.slice(5, 7) <= 5));
function ultimo(g) {
  const t = today(), A = areaDe(g), L = [];
  deMeta(g.id).forEach(x => { if (x.done) L.push(x.doneOn || x.date); for (const d in x.on || {}) if (x.on[d]) L.push(d); });
  (g.steps || []).forEach(s => { if (s.ok && s.on) L.push(s.on); });
  for (const m in g.wk || {}) if (g.wk[m] === true) L.push(add(m, 6) < t ? add(m, 6) : t);
  for (const d in S.days) { const x = S.days[d]; if (x.fo?.[g.id] || (g.art && x.inv) || (/ingles/.test(A) && x.h?.ingles) || (/estudios/.test(A) && x.h?.tfg)) L.push(d); }
  if (/salud|deporte/.test(A)) L.push(acts().find(cuenta)?.t.slice(0, 10));
  if (/lectura/.test(A)) L.push(...(S.ra?.sessions || []).map(s => s.date), films('vista')[0]?.d);
  return L.filter(d => d && d <= t).sort().at(-1) || null;
}
/** Días que lleva quieto un objetivo, o 0 si son menos de dos semanas. */
function quieto(g) {
  const t = today(); if (g.done || parada(g, t)) return 0;
  let b = ultimo(g) || (g.at ? iso(new Date(g.at)) : t); if (/estudios/.test(areaDe(g))) b = [b, t.slice(0, 4) + '-02-01'].sort()[1];
  const n = diff(t, b); return n >= 14 ? n : 0;
}
function quietos() {
  const l = goals().map(g => [g, quieto(g)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]); if (!l.length) return '';
  return `<div class="avz"><p><b>${l.length === 1 ? 'Un objetivo quieto' : `${l.length} objetivos quietos`} desde hace dos semanas o más.</b> ${l.map(([g, n]) => `${esc(mapName(g))}, ${n} días`).join('; ')}.</p></div>`;
}
function metaTareas(g) {
  const l = deMeta(g.id).filter(t => !t.done).sort((a, b) => (a.date || '9').localeCompare(b.date || '9')), q = quieto(g), t = today();
  return `${q ? `<p class="sm" style="color:var(--dn)"><b>Quieto desde hace ${q} días.</b> Ponle una tarea pequeña para esta semana.</p>` : ''}${l.length ? `<div><h3>Tareas de este objetivo</h3><ul class="li">${l.slice(0, 5).map(x => `<li>${ck('done', x.id + '|' + t, x.rep ? !!x.on?.[t] : false, 'Hecho: ' + x.text)}<button class="tx" data-a="task" data-v="${x.id}">${esc(x.text)}<small>${esc(cuando(x)) || 'sin fecha'}</small></button></li>`).join('')}</ul>${l.length > 5 ? `<p class="mut sm">y ${l.length - 5} más</p>` : ''}</div>` : ''}`;
}

/* ---- Mínimos semanales que se marcan solos ---- */
const primero = (s, n) => +(String(s || '').match(/\d+/) || [n])[0] || n;
function minAuto(g, m) {
  const A = areaDe(g), ds = [0, 1, 2, 3, 4, 5, 6].map(i => add(m, i)), dh = k => ds.filter(d => day(d).h?.[k]).length;
  if (g.art) return {n: invSem(m), k: primero(g.min, 1), u: 'artículos'};
  if (/salud|deporte/.test(A)) return {n: entrenosDe(m).length, k: primero(g.min, 2), u: 'entrenos'};
  if (/lectura/.test(A) && (S.ra || ds.some(d => day(d).read))) { const p = primero(g.min, 10); return {n: ds.filter(d => pagesOn(d) >= p).length, k: 7, u: `días con ${p} páginas`}; }
  if (/ingles/.test(A)) return {n: dh('ingles'), k: primero(g.min, 3), u: 'sesiones'};
  if (/estudios/.test(A)) return {n: dh('tfg'), k: primero(g.min, 3), u: 'bloques de TFG'};
  if (/ingresos/.test(A) && /hora/.test(g.min || '')) return {n: ds.reduce((a, d) => a + (day(d).fo?.[g.id] || 0), 0), k: primero(g.min, 2) * 60, u: 'minutos en Modo foco'};
  return null;
}
const minOk = (g, m) => { const a = minAuto(g, m); return !!a && a.n >= a.k; };
function autoMarca() {
  if (mode === 'loading' || (mode === 'db' && !S.listo)) return; const t = today();
  // Solo marca lo cumplido y nunca pisa lo que hayas puesto tú.
  weekly().forEach(g => [mon(t), add(mon(t), -7)].forEach(m => { if (g.wk?.[m] == null && minOk(g, m)) save('goals/' + g.id, {wk: {[m]: true}}); }));
  const tc = toques(); for (let i = 0; i < 7; i++) { const d = add(t, -i); if (tc(d)) { if (!(S.meta.pulso?.d >= d)) save('meta/pulso', {d}); break; } }
}
const minLinea = (g, m) => { const a = minAuto(g, m); return a ? `<p class="mut sm">Llevas ${num(a.n)} de ${a.k} ${a.u}. ${a.n >= a.k ? 'Marcado solo.' : 'Se marca solo al llegar.'}</p>` : ''; };
/** Al acabar un bloque de Modo foco: suma los minutos a su objetivo y marca inglés o TFG. */
function sumaFoco(f) {
  const d = today(), g = metaDe(S.tasks[f.id] || {text: f.t}), x = {focus: (day(d).focus || 0) + f.min};
  if (g) { const n = (day(d).fo?.[g.id] || 0) + f.min, A = areaDe(g); x.fo = {[g.id]: n}; if (/ingles/.test(A) && n >= 20) x.h = {ingles: true}; if (/estudios/.test(A) && n >= 45) x.h = {tfg: true}; }
  save('days/' + d, x);
}

/* ---- ¿Te cabe el día? Lo que tiene hora ocupa su sitio; lo demás se reparte en los huecos ---- */
const diaDe = () => { const d = set().dia || {}; return [mins(d.a || '09:00'), mins(d.b || '23:00')]; };
// La duración que digas; si no, la de su franja, la que ponga el texto («1 hora», «45 min») o media hora.
const dura = t => { if (t.min) return t.min; if (t.time && t.end > t.time) return mins(t.end) - mins(t.time); const m = llano(t.text || '').match(/\b(\d+(?:[.,]\d)?) ?(horas?|minutos?|min)\b/); return m ? Math.max(10, Math.min(300, Math.round(parseFloat(m[1].replace(',', '.')) * (m[2][0] === 'h' ? 60 : 1)))) : 30; };
function huecos(d, sin) {
  const [a, b] = diaDe(), t = today(), ini = d === t ? Math.max(a, Math.ceil((nowMin() + 1) / 15) * 15) : a, oc = [];
  gcal().forEach(e => { if (e.d === d && e.h) oc.push([mins(e.h), e.f > e.h ? mins(e.f) : mins(e.h) + 60]); });
  tasksOn(d).forEach(x => { if (!x.ok && x.time && x.id !== sin && (x.rep || x.date === d)) oc.push([mins(x.time), mins(x.time) + dura(x)]); });
  oc.sort((x, y) => x[0] - y[0]); const G = []; let p = ini; for (const [x, y] of oc) { if (x > p) G.push([p, Math.min(x, b)]); p = Math.max(p, y); } if (p < b) G.push([p, b]);
  return {ini, fin: b, G: G.filter(g => g[1] - g[0] >= 10)};
}
function reparto(d, dur = {}) {
  const H = huecos(d), G = H.G.map(g => [...g]), t = today(); if (d < t || H.ini >= H.fin) return null;
  const L = [...planWeek(mon(d)).filter(s => s.date === d && !s.ok).map(s => ({ses: 1, id: s.key, text: s.n, min: planMin(s)})), ...tasksOn(d).filter(x => !x.ok && (!x.time || (!x.rep && x.date < d))).map(x => ({id: x.id, text: x.text, rep: !!x.rep, top: x.top, min: dur[x.id] || dura(x)}))];
  const free = G.reduce((s, g) => s + g[1] - g[0], 0), need = L.reduce((s, x) => s + x.min, 0);
  L.forEach(x => { const g = G.find(g => g[1] - g[0] >= x.min); if (g) { x.h = g[0]; g[0] += x.min; } });
  return {L, free, need, no: L.filter(x => x.h == null)};
}
const noCabe = (d, r = reparto(d)) => !r?.no.length ? '' : r.need > r.free ? `Necesitas ${hTxt(r.need)} y te ${r.free >= 60 && r.free < 120 ? 'queda' : 'quedan'} ${hTxt(r.free)}.` : `No queda un hueco seguido para «${esc(r.no[0].text)}».`;
const diaN = d => d === today() ? 'Hoy' : d === add(today(), 1) ? 'Mañana' : `El ${DL[dow(d)]} ${D(d).getDate()}`;
const cabeAviso = () => { const t = today(), r = reparto(t); if (!r) return ''; const x = noCabe(t, r); return x ? `<div class="avz"><p><b>Hoy no te cabe todo.</b> ${x}</p><button class="btn" data-a="horas" data-v="${t}">Ver y poner horas</button></div>` : ''; };
const DUR = [15, 30, 45, 60, 90, 120, 180];
function propuestas(d, min, sin) { const o = new Set(); huecos(d, sin).G.forEach(([a, b]) => { if (b - a >= min) o.add(a); [660, 960, 1080, 1200].forEach(h => { if (h > a && h + min <= b) o.add(h); }); }); return [...o].sort((a, b) => a - b).slice(0, 5); }
/* Al apuntar algo suelto sin hora: ¿cuándo lo haces? */
function horaSheet(id, min) {
  const t = S.tasks[id]; if (!t) return closeSheet(); min = min || dura(t); let d = t.date || today(), P = propuestas(d, min, id), otro = '';
  if (!P.length) { otro = `${diaN(d)} ya no te cabe. `; for (let i = 0; i < 7 && !P.length; i++) { d = add(d, 1); P = propuestas(d, min, id); } }
  sheet(`<h2>${esc(t.text)}</h2><div class="st" style="gap:6px"><b class="sm">Cuánto te llevará</b><div class="chips">${DUR.slice(0, 6).map(n => `<button class="chip" data-a="hsmin" data-v="${id}|${n}" aria-pressed="${n === min}">${hTxt(n)}</button>`).join('')}</div></div>
  <div class="st" style="gap:6px"><b class="sm">${otro}${P.length ? `${diaN(d)}, ¿a qué hora?` : 'No hay hueco en una semana.'}</b><div class="pgs">${P.map(h => `<button data-a="hsok" data-v="${id}|${d}|${h}|${min}">${hAt(h)}–${hAt(h + min)}</button>`).join('')}</div></div>
  <label>Otra hora<input type="time" data-c="hsot" data-v="${id}|${d}|${min}"></label><div class="row sp"><button class="btn" data-a="close">Dejar sin hora</button><button class="lk sm" data-a="hsno">No preguntar más</button></div>`);
}
const ponHora = (id, d, h, min) => save('tasks/' + id, {date: d, time: hAt(h), end: h + min < 1440 ? hAt(h + min) : null, min});
/* El día entero, repartido. */
function horasSheet(d) {
  S.hh = S.hh?.d === d ? S.hh : {d, dur: {}}; const r = reparto(d, S.hh.dur), [a, b] = diaDe(), top = $('#sheet').hidden ? 0 : $('#panel').scrollTop, x = r && noCabe(d, r);
  sheet(`<h2>${diaN(d)}, por horas</h2>${!r ? '<p>El día ya se ha acabado según tu horario.</p>' : !r.L.length ? '<p>Todo tiene ya su hora.</p>' : `<p>${x ? `<b>No te cabe todo.</b> ${x} Pasa algo a otro día o acórtalo.` : `Te cabe: ${hTxt(r.need)} de tareas y ${hTxt(r.free)} libres.`}</p><ul class="li hrs">${r.L.map(q => `<li><span class="tx">${esc(q.text)}<small>${q.h == null ? '<b class="dn">sin hueco</b>' : `${hAt(q.h)}–${hAt(q.h + q.min)}`}${q.ses ? ' · entreno' : q.rep ? ' · se repite' : ''}</small></span>${q.ses || q.rep ? `<span class="mut sm">${hTxt(q.min)}</span>` : `<select data-c="hdur" data-v="${q.id}" aria-label="Duración de ${esc(q.text)}">${[...new Set([...DUR, q.min])].sort((m, n) => m - n).map(n => `<option value="${n}" ${n === q.min ? 'selected' : ''}>${hTxt(n)}</option>`).join('')}</select>${q.h == null ? `<button class="btn" data-a="hman" data-v="${q.id}">A ${d === today() ? 'mañana' : 'otro día'}</button>` : ''}`}</li>`).join('')}</ul>`}
  <div class="g2"><label>Mi día empieza<input type="time" data-c="diaset" data-v="a" value="${hAt(a)}"></label><label>y acaba<input type="time" data-c="diaset" data-v="b" value="${hAt(b)}"></label></div><div class="row sp">${r?.L.some(q => q.h != null && !q.ses && !q.rep) ? '<button class="btn p" data-a="hsave">Guardar estas horas</button>' : ''}<button class="btn" data-a="close">Cerrar</button></div>`);
  $('#panel').scrollTop = top;
}

/* ---- Cierre de la noche y repaso de lo atrasado: cada tarea, a su sitio ---- */
const diaCierre = () => NOW().getHours() < 5 ? add(today(), -1) : today();
const atrasadas = () => Object.entries(S.tasks).map(([id, t]) => ({id, ...t})).filter(t => !t.rep && !t.done && t.date && t.date < today());
function cierreSheet(v) {
  if (v === 'dia' || v === 'atras') {
    const d = diaCierre(), all = Object.entries(S.tasks).map(([id, t]) => ({id, ...t}));
    const l = v === 'atras' ? atrasadas() : all.filter(t => t.rep ? t.rep.includes(dow(d)) && (t.from || '') <= d && !t.on?.[d] : !t.done && t.date && t.date <= d);
    S.cie = {v, d, l: l.sort((a, b) => (b.date || '9').localeCompare(a.date || '9') || (a.time || '99').localeCompare(b.time || '99')), h: {}, ses: v === 'dia' ? planWeek(mon(d)).filter(s => s.date === d && !s.ok && !s.race) : []};
  }
  const C = S.cie; if (!C) return; const man = add(diaCierre(), 1), top = $('#sheet').hidden ? 0 : $('#panel').scrollTop, falta = C.l.filter(t => !C.h[t.id]).length + C.ses.filter(s => !C.h[s.key]).length, x = noCabe(man);
  const b = (a, id, t, c = '') => `<button class="chip ${c}" data-a="cie" data-v="${a}|${id}">${t}</button>`, hecho = (id) => `<div class="row sp nw"><span class="sm up">${C.h[id]}</span><button class="lk sm" data-a="cie" data-v="undo|${id}">Deshacer</button></div>`;
  sheet(`<h2>${C.v === 'atras' ? 'Repasar lo atrasado' : 'Cerrar el día'}</h2>${C.l.length + C.ses.length ? `<p class="mut">${falta ? `${falta === 1 ? 'Queda 1 cosa' : `Quedan ${falta} cosas`} por decidir.` : 'Todo decidido.'}</p>` : '<p>No queda nada pendiente.</p>'}
  ${C.v !== 'atras' && S.meta.cabeza ? cabCierre(C.d) : ''}<ul class="ci">${C.l.map(t => `<li><b>${esc(t.text)}</b>${t.date && t.date < C.d ? `<small class="mut">desde el ${fd(t.date)}</small>` : t.rep ? '<small class="mut">se repite</small>' : ''}${C.h[t.id] ? hecho(t.id) : `<div class="chips">${b('ok', t.id, 'Hecha')}${t.rep ? '' : b('man', t.id, 'Mañana') + `<label class="chip dt">Otro día<input type="date" min="${man}" data-c="cidia" data-v="${t.id}" aria-label="Otro día para ${esc(t.text)}"></label>` + b('va', t.id, 'La estoy haciendo') + b('del', t.id, 'Borrar', 'dn')}</div>`}</li>`).join('')}${C.ses.map(s => `<li><b>${esc(s.n)}</b><small class="mut">entreno del plan</small>${C.h[s.key] ? hecho(s.key) : `<div class="chips">${b('sok', s.key, 'Hecho')}${b('sman', s.key, 'Mañana')}</div>`}</li>`).join('')}</ul>
  ${x ? `<div class="avz"><p><b>Mañana no te cabe todo.</b> ${x}</p></div>` : ''}<div class="row sp"><button class="btn p" data-a="close">Listo</button>${C.l.filter(t => !t.rep && !C.h[t.id]).length > 1 ? '<button class="btn" data-a="cie" data-v="todas|">Todas a mañana</button>' : ''}</div>`);
  $('#panel').scrollTop = top;
}
function cierreHaz(v, dia) {
  const [a, id] = v.split('|'), C = S.cie, man = add(diaCierre(), 1), t = C.l.find(x => x.id === id), d = C.d;
  if (a === 'todas') { C.l.forEach(x => { if (!x.rep && !C.h[x.id]) { save('tasks/' + x.id, {date: man}); C.h[x.id] = 'Pasada a mañana'; } }); }
  else if (a === 'sok' || a === 'sman') { save('meta/plan', a === 'sok' ? {ok: {[id]: true}} : {mv: {[id]: man}}); C.h[id] = a === 'sok' ? 'Hecho' : 'Pasado a mañana'; }
  else if (a === 'undo' && !t) { save('meta/plan', {ok: {[id]: false}, mv: {[id]: d}}); delete C.h[id]; }
  else if (a === 'undo') { const {id: _, ...o} = t; if (S.tasks[id]) save('tasks/' + id, t.rep ? {on: {[d]: false}} : {date: t.date, done: false, doneOn: null, va: t.va || null}); else save('tasks/' + id, o); delete C.h[id]; }
  else {
    if (a === 'ok') save('tasks/' + id, t.rep ? {on: {[d]: true}} : {done: true, doneOn: d}); if (a === 'man') save('tasks/' + id, {date: man}); if (a === 'dia') save('tasks/' + id, {date: dia}); if (a === 'va') save('tasks/' + id, {va: d}); if (a === 'del') drop('tasks/' + id);
    C.h[id] = {ok: 'Hecha', man: 'Pasada a mañana', dia: dia && `Pasada al ${fd(dia)}`, va: 'En ello: sigue en tu lista', del: 'Borrada'}[a];
  }
  refresh(true); cierreSheet();
}
/* Avisos de encima de las tareas de hoy. */
function avisosHoy() {
  const n = atrasadas().length, l = tasksOn(today()).filter(x => !x.ok).length, h = NOW().getHours();
  return paradoAviso() + cabeAviso() + (n > 2 ? `<div class="avz"><p><b>${n} atrasadas.</b> Decide qué haces con cada una.</p><button class="btn" data-a="cierre" data-v="atras">Repasar</button></div>` : '') + ((h >= 21 || h < 5) && (cabToca() || l && n <= 2) ? '<div class="row"><button class="btn" data-a="cierre" data-v="dia">Cerrar el día</button></div>' : '');
}

/* ---- Modo vuelta: tras 4 días sin tocar nada, una sola cosa fácil ---- */
function toques() { const sc = dayScore(), su = S.bd['cuerpo-supl']?.on || {}; return d => { const x = day(d); return sc(d).length > 0 || x.mood != null || Object.values(x.body || {}).some(Boolean) || !!x.water || Object.values(su[d] || {}).some(Boolean); }; }
const VUELTA = 4;
function parado() { const t = today(), tc = toques(); if (tc(t) || S.meta.pulso?.d === t) return 0; for (let n = 0; n < 90; n++) { const d = add(t, -1 - n); if (tc(d) || S.meta.pulso?.d === d) return n; } return 0; }
const enVuelta = () => { const v = S.meta.vuelta || {}, t = today(); return v.d !== t && v.ver !== t && parado() >= VUELTA; };
const facil = () => [['Lee 10 minutos', books('leyendo')[0]?.t || ''], ['Sal a andar 10 minutos', 'Sin reloj y sin objetivo'], ...(goals().some(g => /ingles/.test(areaDe(g)) && !g.done) ? [['Inglés, 10 minutos', 'Un vídeo o un ejercicio corto']] : []), ['Ordena tu mesa 5 minutos', '']];
function vueltaTile() {
  const F0 = facil(), [t, s] = F0[(S.vu || 0) % F0.length], n = atrasadas().length, p = parado();
  return `<section class="t z vta"><p class="mut">Llevas ${p} días sin apuntar nada. Hoy, solo esto:</p><h1>${esc(t)}</h1>${s ? `<p>${esc(s)}</p>` : ''}<div class="row"><button class="btn p" data-a="vok">Hecho</button><button class="btn" data-a="vfo">Poner ${/5 min/.test(t) ? 5 : 10} minutos</button><button class="btn" data-a="vot">Otra cosa</button></div></section><p class="mut" style="flex:1 1 100%">${n ? `${n === 1 ? 'He apartado 1 tarea atrasada' : `He apartado ${n} tareas atrasadas`}, sin borrar nada. Cuando hagas esto vuelve todo.` : 'Cuando lo hagas, vuelve todo lo demás.'} <button class="lk" data-a="vver">Ver todo ya</button></p>`;
}

/* ---- Ritmo: si vas por delante o por detrás de lo que tocaría a día de hoy ---- */
const parteAno = Y => { const t = today(), a = Y + '-01-01', b = Y + '-12-31'; return t < a ? 0 : t > b ? 1 : (diff(t, a) + 1) / (diff(b, a) + 1); };
const barraR = (x, meta, Y, f = parteAno(Y)) => `<div class="rit"><div class="bar"><i style="width:${Math.min(100, x / meta * 100)}%"></i></div>${f > 0 && f < 1 ? `<u style="left:${f * 100}%" title="Aquí tocaría ir hoy"></u>` : ''}</div>`;
const ritDif = (n, [u, us]) => { const e = Math.trunc(n); return e ? `<b class="${e > 0 ? 'up' : 'dn'}">Vas ${Math.abs(e)} ${Math.abs(e) === 1 ? u : us} por ${e > 0 ? 'delante' : 'detrás'}.</b>` : '<b>Vas al día.</b>'; };
/** Cada cuánto toca uno. Con menos de uno por semana se dice en días. */
const cadencia = (n, dias, [u, us]) => { const w = n / dias * 7; return w >= 1 ? `${num(w)} ${us} por semana` : `un ${u} cada ${Math.max(1, Math.floor(dias / n))} días`.replace('un peli', 'una peli'); };
function ritmo(x, meta, Y, u) {
  const f = parteAno(Y), t = today(), dias = diff(Y + '-12-31', Y + '-01-01') + 1; if (x >= meta) return '<b class="up">Conseguido.</b>'; if (!f) return `Empieza el 1 de enero: ${cadencia(meta, dias, u)}.`; if (f === 1) return `Te quedaste a ${meta - x}.`;
  return `${ritDif(x - meta * f, u)} Para llegar, ${cadencia(meta - x, diff(Y + '-12-31', t) + 1, u)}.`;
}
/** Objetivos del tipo «45 de 52 semanas con 3 o más entrenos»: el indicador se cuenta solo. */
function semBox(g, Y) {
  const q = (g.ind || '').match(/(\d+) de (\d+) semanas con (\d+) o más entrenos/i); if (!q) return ''; const [meta, tot, n] = q.slice(1).map(Number), t = today(), u = ['semana', 'semanas'];
  let ok = 0, van = 0; for (let m = mon(Y + '-01-01'); m <= t && m <= Y + '-12-31'; m = add(m, 7)) { if (!add(m, 6).startsWith(String(Y))) continue; const e = [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => a + actsOn(add(m, i)).filter(cuenta).length, 0) >= n; if (e) ok++; if (e || add(m, 6) < t) van++; }
  return `<div class="st" style="gap:4px"><span class="sm"><b>${ok}</b> de ${meta} semanas con ${n} entrenos o más</span>${barraR(ok, meta, Y, van / tot)}<p class="sm">${ok >= meta ? '<b class="up">Conseguido.</b>' : van ? `${ritDif(ok - meta / tot * van, u)} ${tot - meta - (van - ok) >= 0 ? `Puedes fallar ${plural(tot - meta - (van - ok), 'semana', 'semanas')} más y llegar.` : 'Ya no salen las cuentas, pero cada semana suma.'}` : `Se cuenta desde el lunes ${fd(mon(Y + '-01-01'))}. Puedes fallar ${tot - meta} semanas y llegar.`}</p></div>`;
}

/* ---- Tres prioridades de la semana: reviews/<lunes>.pr = [{t, ok}] ---- */
const prios = m => (S.reviews[m]?.pr || []).filter(x => x?.t);
// El domingo se elige la semana siguiente; el resto de días, la que está en marcha.
const prioSem = () => { const t = today(); return dow(t) === 6 ? add(t, 1) : mon(t); };
const prioLista = (m, corto) => `<ul class="li pri">${prios(m).map((x, i) => `<li class="${x.ok ? 'done' : ''}">${ck('prok', `${m}|${i}`, x.ok, (x.ok ? 'Desmarcar ' : 'Hecha: ') + x.t)}<button class="tx" data-a="prio" data-v="${m}">${esc(x.t)}</button></li>`).join('')}</ul>`;
function prioTile() {
  const t = today(), m = mon(t), s = prioSem(), P = prios(m), dom = s !== m, falta = !prios(s).length; if (!P.length && !(falta && (dom || dow(t) < 3))) return dom && !falta ? `<section class="t f prt"><div class="row sp nw"><div class="tt">La semana que viene</div><button class="lk sm" data-a="prio" data-v="${s}">Cambiar</button></div>${prioLista(s)}</section>` : '';
  const boton = falta ? `<div class="row sp nw"><p>${dom ? 'Mañana empieza semana.' : 'Tres cosas, y el resto es extra.'}</p><button class="btn p" data-a="prio" data-v="${s}" style="flex:none">Elegir las tres</button></div>` : dom ? `<p class="mut sm">La semana que viene ya está elegida. <button class="lk" data-a="prio" data-v="${s}">Verla</button></p>` : '';
  return `<section class="t f prt"><div class="row sp nw"><div class="tt">${P.length ? 'Prioridades de esta semana' : dom ? 'Prioridades de la semana que viene' : 'Prioridades de esta semana'}</div>${P.length ? `<span class="mut sm">${P.filter(x => x.ok).length} de ${P.length}</span>` : ''}</div>${P.length ? prioLista(m) : ''}${boton}</section>`;
}
function prioCard(m) {
  const P = prios(m), t = today(), pasada = add(m, 6) < t, s = prioSem();
  return `<div class="two">${card('Tres prioridades', P.length ? `${P.filter(x => x.ok).length} de ${P.length}` : '', `${P.length ? prioLista(m) : `<p class="mut">${pasada ? 'No elegiste ninguna esa semana.' : 'Sin elegir.'}</p>`}${pasada ? '' : `<button class="btn" data-a="prio" data-v="${m}">${P.length ? 'Cambiar' : 'Elegir'}</button>`}${m === mon(t) && s !== m ? `<button class="btn ${prios(s).length ? '' : 'p'}" data-a="prio" data-v="${s}">${prios(s).length ? 'Ver las de la semana que viene' : 'Elegir las de la semana que viene'}</button>` : ''}`)}</div>`;
}
/** Ideas para no partir de cero: lo que quedó sin hacer, los pasos que vencen pronto y la carrera si cae esa semana. */
function prioIdeas(m) {
  const L = prios(add(m, -7)).filter(x => !x.ok).map(x => x.t), fin = add(m, 6);
  planWeek(m).filter(s => s.race).forEach(s => L.push(s.n));
  goals().filter(g => !g.done).flatMap(g => g.steps.filter(s => !s.ok && s.due && s.due <= add(fin, 14)).map(s => ({t: s.t, d: s.due}))).sort((a, b) => a.d.localeCompare(b.d)).forEach(s => L.push(s.t));
  Object.values(S.tasks).filter(x => !x.done && !x.rep && x.date && x.date <= fin && (x.goal || metaDe(x))).sort((a, b) => a.date.localeCompare(b.date)).forEach(x => L.push(x.text));
  return [...new Set(L)].slice(0, 6);
}
function prioSheet(m) {
  const P = prios(m), I = prioIdeas(m).filter(x => !P.some(p => p.t === x)), w = weekly(), a = add(m, -7), n = w.filter(g => g.wk?.[a] === true).length, ant = prios(a);
  sheet(`<h2>Tres prioridades</h2><p class="mut">Semana del ${fd(m)} al ${fd(add(m, 6))}. Las que, si salen, hacen buena la semana.</p>${m > '2026-12-28' && (w.length || ant.length) ? `<p class="sm">La semana anterior: ${[w.length && `${n} de ${w.length} objetivos con el mínimo`, ant.length && `${ant.filter(x => x.ok).length} de ${ant.length} prioridades`].filter(Boolean).join(' y ')}.</p>` : ''}
  ${[0, 1, 2].map(i => `<input id="pr-${i}" class="pri" data-k data-enter="prsave" data-v="${m}" maxlength="120" value="${esc(P[i]?.t || '')}" placeholder="${['La más importante', 'La segunda', 'La tercera'][i]}" aria-label="Prioridad ${i + 1}">`).join('')}
  ${I.length ? `<h3>Ideas, toca una</h3><div class="chips">${I.map(x => `<button class="chip pid" data-a="pridea">${esc(x)}</button>`).join('')}</div>` : ''}<div class="row"><button class="btn p" data-a="prsave" data-v="${m}">Guardar</button><button class="btn" data-a="close">Cerrar</button></div>`);
}

/* ---- Camino del dinero ---- */
function camino() {
  const g = goals().find(x => /dinero/.test(areaDe(x)) && !x.done), V = Object.entries(S.meta.valor?.d || {}).sort(), K = S.meta.camino || {}, t = today(); if (!g || !V.length) return null;
  const meta = +(g.name.match(/(\d{1,3}(?:\.\d{3})+|\d{4,})\s*€/)?.[1] || '10000').replace(/\./g, ''), otro = K.otro || 0, ya = V.at(-1)[1] + otro, mes = K.mes ?? 100, fin = g.due || t.slice(0, 4) + '-12-31', Y = fin.slice(0, 4);
  const ult = k => iso(new Date(+k.slice(0, 4), +k.slice(5), 0, 12)), M = []; for (let d = new Date(+t.slice(0, 4), +t.slice(5, 7), 1, 12); iso(d) <= fin; d.setMonth(d.getMonth() + 1)) M.push(iso(d));
  const ver = ['06', '07', '08', '09'].map(m => Y + '-' + m).filter(k => ult(k) > t && ult(k) <= fin).map(k => ({k, v: K.v?.[k] ?? null})), fijo = mes * M.length, sv = ver.reduce((a, x) => a + (x.v || 0), 0), libres = ver.filter(x => x.v == null).length;
  // Aportaciones sueltas. Las que ya han pasado están dentro de lo que dice la hoja; solo suman a la previsión las que faltan.
  const ex = Object.entries(K.x || {}).filter(([, x]) => x?.v && x.d <= fin).map(([id, x]) => ({id, ...x})).sort((a, b) => a.d.localeCompare(b.d)), sx = ex.filter(x => x.d > t).reduce((a, x) => a + x.v, 0), total = ya + fijo + sv + sx, falta = Math.max(0, meta - total);
  // Tu plan a día de hoy: con lo que empezaste el año, más el fijo y los veranos ya cobrados.
  const ini = V.filter(([d]) => d <= Y + '-01-01').at(-1), meses = +t.slice(5, 7) - 1, plan = t >= Y + '-02-01' && ini ? ini[1] + otro + mes * meses + Object.entries(K.v || {}).filter(([k, v]) => v && k.startsWith(Y) && ult(k) <= t).reduce((a, x) => a + x[1], 0) : null;
  return {g, V, meta, otro, ya, mes, fin, M, ver, ult, fijo, sv, ex, sx, total, falta, libres, dif: plan == null ? null : ya - plan};
}
function caminoFrase(c) {
  const e = n => eur(n, 0); if (c.ya >= c.meta) return `Ya has llegado a ${e(c.meta)}.`;
  return c.falta < 1 ? `<b>Así llegas a ${e(c.total)}</b> el ${fd(c.fin)}, sin contar lo que suba o baje la bolsa.` : `Con ${[`${e(c.mes)} al mes`, c.sv && `${e(c.sv)} del verano`, c.sx && `${e(c.sx)} de extras previstos`].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' y $1')} llegas a ${e(c.total)}. <b>Faltan ${e(c.falta)}</b>${c.libres ? `, entre el verano y lo que metas de más. Para hacerte una idea, son ${e(Math.ceil(c.falta / c.libres))} en cada uno de los ${c.libres} meses de verano.`.replace('cada uno de los 1 meses', 'el mes que queda') : '. Con una aportación extra o subiendo la mensual lo cubres.'}`;
}
function dineroCard() {
  const c = camino(); if (!c) return ''; const t = today(), xs = [], v = []; let a = c.ya; const H = Object.fromEntries(c.V);
  let last = null; for (let d = c.V[0][0]; d <= c.fin && xs.length < 800; d = add(d, 1)) { xs.push(d); if (d <= t) { last = H[d] ?? last; v.push(last + c.otro); } else { if (c.M.includes(d)) a += c.mes; const s = c.ver.find(x => c.ult(x.k) === d); if (s) a += s.v || 0; a += c.ex.filter(x => x.d === d).reduce((n, x) => n + x.v, 0); v.push(a); } }
  const hoy = xs.indexOf(t);
  return `<section class="card" id="camino"><header><h2>Camino a ${eur(c.meta, 0)}</h2><span>hasta el ${fd(c.fin)} de ${c.fin.slice(0, 4)}</span></header><div class="facts f3"><div><b>${eur(c.ya, 0)}</b><span>ahora</span></div><div><b>${eur(c.total, 0)}</b><span>previsto</span></div><div><b class="${c.falta >= 1 ? 'dn' : 'up'}">${eur(c.falta, 0)}</b><span>por cubrir</span></div></div><p>${caminoFrase(c)}</p>${caminoRit(c)}
  ${hoy >= 0 && hoy < xs.length - 1 ? leyenda([['q-a', 'Tu dinero'], ['q-a pv', 'Previsto'], ['q-c', 'Meta']]) + graf('camino', {xs, s: [{n: 'Dinero', v, c: 'q-a', d: hoy}, {n: 'Meta', v: xs.map(() => c.meta), c: 'q-c'}], hoy, h: 170, fy: x => eur(x, 0), marca: [[hoy, 'hoy']], lab: 'Dinero hasta hoy y previsión hasta la meta'}) : ''}
  <h3>Lo que apartas</h3><div class="g2"><label>Cada mes, fijo<input inputmode="decimal" data-c="cam" data-v="mes" value="${c.mes}"></label>${c.ver.map(x => `<label>${cap(ML[+x.k.slice(5) - 1])}, del sueldo<input inputmode="decimal" data-c="cam" data-v="${x.k}" value="${x.v ?? ''}" placeholder="sin poner"></label>`).join('')}<label>Dinero que no sale en tu hoja<input inputmode="decimal" data-c="cam" data-v="otro" value="${c.otro || ''}" placeholder="0"></label></div><p class="mut sm">Lo del verano se suma al fijo. Puedes dejarlo sin poner hasta que sepas el sueldo. No cuento con que la bolsa suba.</p>
  <h3>Aportaciones extra</h3><p class="mut sm">Para cuando veas una oportunidad y metas dinero de más.</p>${c.ex.length ? `<ul class="li">${c.ex.map(x => `<li><span class="tx">${eur(x.v, 0)}<small>${fd(x.d)} de ${x.d.slice(0, 4)}${x.d > t ? ', prevista' : ''}</small></span><button class="x" data-a="cxd" data-v="${x.id}" aria-label="Quitar aportación">×</button></li>`).join('')}</ul>` : ''}<div class="g2"><label>Cuánto<input id="cx-v" inputmode="decimal" placeholder="€"></label><label>Cuándo<input id="cx-d" type="date" value="${t}" max="${c.fin}"></label></div><button class="btn" data-a="cxa">Añadir extra</button><p class="mut sm">Si la fecha ya ha pasado, el dinero cuenta cuando sale en tu hoja, para no sumarlo dos veces.</p></section>`;
}
const caminoRit = c => c.dif == null || c.ya >= c.meta ? '' : `<p>${Math.abs(c.dif) < Math.max(50, c.mes / 2) ? '<b>Vas al día</b> con tu plan' : `<b class="${c.dif > 0 ? 'up' : 'dn'}">Vas ${eur(Math.abs(c.dif), 0)} por ${c.dif > 0 ? 'delante' : 'detrás'}</b> de tu plan`}, contando lo que se ha movido la bolsa.</p>`;
const caminoMini = g => { const c = /dinero/.test(areaDe(g)) && camino(); return c ? `<div class="st" style="gap:6px"><div class="bar"><i style="width:${Math.min(100, c.ya / c.meta * 100)}%"></i></div><p class="sm">${eur(c.ya, 0)} de ${eur(c.meta, 0)}. ${caminoFrase(c)}</p>${caminoRit(c)}<button class="lk sm" data-a="acamino" style="justify-self:start">Ver el camino</button></div>` : ''; };

/* ---- Test de la mañana: cuatro toques en una pantalla ---- */
const testFin = h => { const t = today(), p = Array.from({length: 28}, (_, i) => hooper(add(t, -i - 1))).filter(x => x != null), m = p.length >= 5 ? prom(p) : null; return `${h} de 28. ${m == null ? 'Guardado.' : h > m + 3 ? 'Más cargado que tu media: hoy, suave.' : h < m - 3 ? 'Más fresco que tu media.' : 'En tu media.'}`; };
function testSheet() {
  const b = day(today()).body || {}, n = HQ.filter(([k]) => b[k]).length;
  sheet(`<h2>¿Cómo estás hoy?</h2><p class="mut">${n ? `${n} de 4` : 'Un toque en cada una'}. El 1 es lo mejor y el 7 lo peor.</p>${HQ.map(([k, q, lo, hi]) => `<div class="st" style="gap:6px"><b class="sm">${q}</b><div class="sev">${[1, 2, 3, 4, 5, 6, 7].map(x => `<button data-a="test" data-v="${k}|${x}" aria-pressed="${b[k] === x}" aria-label="${q}: ${x} de 7">${x}</button>`).join('')}</div><div class="row sp mut" style="font-size:13px"><span>1 ${lo}</span><span>7 ${hi}</span></div></div>`).join('')}<button class="btn" data-a="close" style="justify-self:start">Ahora no</button>`);
}

/* ---- Molestias: un toque es «molesta», dos es «duele» y tres lo quita. Se guardan en days.<día>.mol ---- */
const MOLN = {rodilla: 'Rodilla', gemelo: 'Gemelo', aquiles: 'Aquiles', tobillo: 'Tobillo', pie: 'Pie', muslo: 'Muslo', cadera: 'Cadera', espalda: 'Espalda', hombro: 'Hombro', brazo: 'Codo o muñeca'};
const molDe = d => molLista(day(d).mol), molDice = l => juntaY(l.map(m => m.t));
function molBox(d) {
  const M = day(d).mol || {}, hoy = molDe(d), ayer = molDe(add(d, -1)).filter(m => M[m.z] == null), largo = hoy.map(m => ({...m, k: Array.from({length: 7}, (_, i) => day(add(d, -i)).mol?.[m.z] > 0).filter(Boolean).length})).filter(m => m.k >= 3);
  return `<div class="chips mol">${Object.entries(MOLN).map(([z, n]) => `<button class="chip m${M[z] || 0}" data-a="mol" data-v="${d}|${z}" aria-pressed="${!!M[z]}">${n}${M[z] ? `<small>${M[z] > 1 ? 'duele' : 'molesta'}</small>` : ''}</button>`).join('')}</div>
  ${ayer.length ? `<div class="row sp nw"><p class="sm">El día anterior: ${molDice(ayer)}.</p><button class="btn" data-a="molsi" data-v="${d}" style="flex:none">Sigue igual</button></div>` : ''}${largo.map(m => `<p class="sm">Llevas ${m.k} de los últimos 7 días con ${m.t}. Si no afloja o te cambia la forma de pisar, que lo vea un fisio.</p>`).join('')}
  <p class="mut sm">Un toque, molesta. Dos, duele. Tres, lo quitas.</p>`;
}

/* ---- Semáforo de entreno: la recuperación, el test y las molestias, aplicados a la sesión de hoy. Solo sugiere ---- */
const PORQUE = {Sueño: 'sueño corto', 'Variabilidad (VFC)': 'variabilidad baja', 'Pulso en reposo': 'pulso alto', 'Carga de la semana': 'semana cargada', 'Cómo te notas': 'te notas cargado'};
function semaforo() {
  const e = llegas(), t = today(), mol = molDe(t), P = sesHoy(), C = P.filter(s => !s.ok).map(s => ({s, ...consejo(s, e?.g || 0, mol)})); if (!e && !mol.length) return null;
  const r = [...(e?.L || []).filter(x => x.mal).map(x => PORQUE[x.n]), ...mol.map(m => `${m.n > 1 ? 'te duele' : 'te molesta'} ${m.t}`)].filter(Boolean);
  return {g: Math.max(e?.g || 0, ...C.map(c => c.g)), r, C, hecho: P.length > 0 && !C.length, libre: !P.length, viejo: e && e.d !== t, test: hooper(t) != null};
}
function semTxt(x) { return x.hecho ? 'El entreno de hoy ya está hecho.' : x.libre ? (x.g ? 'Hoy no hay entreno en el plan. Mejor así: descansa.' : 'Hoy no hay entreno en el plan.') : x.C.map(c => (x.C.length > 1 ? `<b>${esc(c.s.n)}:</b> ` : '') + esc(c.t)).join('<br>'); }
function semBloque(btn = true) {
  const x = semaforo(); if (!x) return '';
  return `<div class="smf g${x.g}"><i aria-hidden="true"></i><div class="st" style="gap:4px"><b>${COLOR[x.g]}${x.g && x.r.length ? `<small>${esc(juntaY(x.r))}</small>` : ''}</b><p>${semTxt(x)}</p>${x.viejo ? `<p class="mut sm">Con la noche anterior: la de hoy aún no ha llegado.</p>` : ''}${btn && !x.hecho ? `<button class="lk sm" data-a="testv" style="justify-self:start">${x.test ? cabDe(today()).n == null ? '¿Te duele la cabeza o te molesta algo?' : '¿Te molesta algo?' : 'Hacer el test, cuatro toques'}</button>` : ''}</div></div>`;
}
function testListo() {
  const h = hooper(today());
  const y = $('#panel .cbh') ? $('#panel').scrollTop : 0;
  sheet(`<p class="mut cbh">${h == null ? 'Lo de hoy, en un toque.' : testFin(h)}</p>${cabHoja()}<h2>¿Te molesta algo más?</h2><p class="mut">Si no, dale a Listo.</p>${molBox(today())}${semBloque(false)}<div class="row"><button class="btn p" data-a="close">Listo</button><button class="btn" data-a="testre">Corregir el test</button></div>`); $('#panel').scrollTop = y;
}

/* ---- Datos parados: el Garmin o el Amazfit llevan más de un día sin llegar ---- */
const parados = () => S.listo === false ? [] : relojParado(S.meta, today(), +NOW());
const paradoAviso = () => parados().map(x => `<div class="avz"><p><b>${esc(x.t)}</b> ${esc(x.q)}</p><div class="row nw">${/Conectores/.test(x.q) ? '<button class="btn" data-a="tab" data-v="conectores">Conectores</button>' : ''}<button class="btn" data-a="parx" data-v="${esc(x.k)}">Ya lo sé</button></div></div>`).join('');

/* ---- Apuntar por voz desde el iPhone: un atajo manda lo dictado a la función arc-extra ---- */
async function vozOn(nuevo) {
  if (nuevo && !confirm('El enlace de ahora dejará de funcionar y tendrás que pegar el nuevo en el atajo. ¿Seguir?')) return;
  S.busy.voz = true; refresh(true);
  try { const r = await NUBE.fn({a: 'voz', nuevo: !!nuevo}, 'arc-extra'); S.voz = `${ARC_CONFIG.supabaseUrl}/functions/v1/arc-extra?v=${r.t}`; } catch (e) { toast('No se ha podido crear el enlace. Prueba otra vez.'); }
  S.busy.voz = false; refresh(true);
}
const vozCard = () => card('Apuntar por voz', '', `<p class="mut">Un botón del iPhone: hablas y se apunta en Arc sin abrirlo. Entiende días y horas, y separa varias cosas dichas seguidas.</p>${S.voz ? `<label>Tu enlace privado<input readonly value="${esc(S.voz)}"></label><div class="row"><button class="btn p" data-a="vozcp">Copiar enlace</button><button class="btn" data-a="vozon" data-v="1" ${S.busy.voz ? 'disabled' : ''}>Cambiar enlace</button></div>` : `<button class="btn p" data-a="vozon" ${S.busy.voz ? 'disabled' : ''} style="justify-self:start">${S.busy.voz ? 'Creando…' : 'Ver mi enlace'}</button>`}
  <h3>Montar el atajo, una sola vez</h3>${steps(['Copia tu enlace con el botón de arriba.', 'Abre la app Atajos, pulsa «+» y ponle de nombre «Apuntar en Arc».', 'Añade la acción «Dictar texto» y elige español.', 'Añade «Obtener contenido de URL» y pega el enlace en «URL».', 'Despliega esa acción. En el método pon POST y en el cuerpo de la solicitud, JSON.', 'Añade un campo de tipo Texto. En la clave escribe <b>texto</b> y en el valor elige «Texto dictado».', 'Añade «Mostrar notificación» y, como texto, elige «Contenido de URL».'])}
  <h3>Lanzarlo</h3><p class="mut">Di «Oye Siri, apuntar en Arc». También puedes ponerlo en el botón de acción (Ajustes, Botón de acción, Atajo) o en el toque atrás (Ajustes, Accesibilidad, Tocar, Tocar atrás).</p><p class="mut sm">Sin fecha, va a hoy. Quien tenga el enlace puede apuntarte tareas, pero no leer nada.</p>`);

/* ---- Copia de seguridad: todo lo de Arc en un archivo, sin claves ni enlaces privados ---- */
function copiaDatos() {
  const o = {arc: 1, hecha: NOW().toISOString()}; COLS.forEach(c => o[c] = {...S[c]}); ['salida', 'fuentes', 'raw_strava', 'raw_cartera'].forEach(k => delete o.meta[k]); if (S.ra) o.lectura = S.ra; return o;
}
async function copia() {
  const n = `arc-${today()}.json`, f = new File([JSON.stringify(copiaDatos())], n, {type: 'application/json'});
  try { if (S.web?.ios && navigator.canShare?.({files: [f]})) await navigator.share({files: [f]}); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } save('meta/copia', {d: today()}); refresh(true); } catch (e) { if (e?.name !== 'AbortError') toast('No se ha podido guardar la copia.'); }
}
const copiaCard = () => card('Copia de seguridad', S.meta.copia?.d ? `última, ${fd(S.meta.copia.d)}` : '', '<p class="mut">Descarga todo lo que hay en Arc en un archivo. No lleva claves ni enlaces privados.</p><button class="btn" data-a="copia" style="justify-self:start">Descargar copia</button>');

/* ---- El mes en cifras, contra el anterior ---- */
function hechas() { const H = {}; Object.values(S.tasks).forEach(t => { const d = t.done && (t.doneOn || t.date); if (d) H[d] = (H[d] || 0) + 1; for (const k in t.on || {}) if (t.on[k]) H[k] = (H[k] || 0) + 1; }); return H; }
function mesDatos(a, b) {
  const ds = []; for (let d = a; d <= b; d = add(d, 1)) ds.push(d); const A = acts().filter(x => x.t.slice(0, 10) >= a && x.t.slice(0, 10) <= b), a0 = acts().at(-1)?.t.slice(0, 10), H = hechas(), h0 = Object.keys(H).sort()[0], r0 = S.ra ? S.ra.sessions.map(s => s.date).sort()[0] : Object.keys(S.days).filter(d => S.days[d].read).sort()[0], f0 = Object.keys(S.days).filter(d => S.days[d].focus).sort()[0], F0 = films('vista').filter(f => f.d), sum = f => ds.reduce((s, d) => s + (f(d) || 0), 0), med = k => { const l = ds.map(d => k === 'bed' ? move(d).bed && noche(move(d).bed) : k === 'pasos' ? move(d).pasos : noc(k, d)).filter(x => x != null); return l.length >= Math.min(5, ds.length / 2) ? prom(l) : null; }, V = Object.entries(S.meta.valor?.d || {}).sort(), vf = V.filter(x => x[0] <= b).at(-1), vi = V.filter(x => x[0] < a).at(-1) || V.find(x => x[0] >= a && x[0] <= b);
  return {ent: a0 && a0 <= b ? A.filter(cuenta).length : null, km: a0 && a0 <= b ? A.filter(x => isRun(x.k)).reduce((s, x) => s + x.d, 0) : null, h: med('h'), bed: med('bed'), vfc: med('vfc'), fc: med('fc'), pas: med('pasos'), pag: r0 && r0 <= b ? sum(pagesOn) : null, tar: h0 && h0 <= b ? sum(d => H[d]) : null, foc: f0 && f0 <= b ? sum(d => day(d).focus) : null, pel: F0.length && F0.at(-1).d <= a ? F0.filter(f => f.d >= a && f.d <= b).length : null, din: vf && vf[0] >= a ? vf[1] : null, dd: vf && vi && vf[0] >= a && vf[0] > vi[0] ? vf[1] - vi[1] : null};
}
const MF = [['ent', 'Entrenos', v => num(v, 0), 1], ['km', 'Km corridos', v => num(v), 1], ['h', 'Sueño por noche', v => hm(v), 1, d => minTxt(d * 60)], ['bed', 'Te acuestas a las', v => hhmm(v), -1, d => minTxt(d)], ['vfc', 'VFC', v => `${num(v, 0)} ms`, 1], ['fc', 'Pulso en reposo', v => `${num(v, 0)} ppm`, -1], ['pas', 'Pasos al día', v => num(v, 0), 1], ['pag', 'Páginas leídas', v => num(v, 0), 1], ['tar', 'Tareas hechas', v => num(v, 0), 1], ['foc', 'Modo foco', v => hTxt(v), 1], ['pel', 'Películas', v => num(v, 0), 0], ['din', 'Dinero al acabar', v => eur(v, 0), 1]];
const mesFin = k => iso(new Date(+k.slice(0, 4), +k.slice(5), 0, 12)), mesMas = (k, n) => iso(new Date(+k.slice(0, 4), +k.slice(5) - 1 + n, 1, 12)).slice(0, 7), mesN = k => ML[+k.slice(5) - 1];
function mesPar(k) { const t = today(), a = k + '-01', fin = mesFin(k), b = fin < t ? fin : t, p = mesMas(k, -1), pa = p + '-01', pf = mesFin(p), n = diff(b, a), pb = b === fin ? pf : [add(pa, n), pf].sort()[0]; return {k, p, b, entero: b === fin, n: n + 1, x: mesDatos(a, b), y: mesDatos(pa, pb)}; }
const mesDif = (q, x, y) => { if (x == null || y == null) return ['—', '']; const f = q[4] || q[2], F = q[2](x), G = q[2](y), d = x - y, poco = q[0] === 'bed' ? Math.abs(d) < 10 : Math.abs(d) < Math.abs(y) * .03; return F === G ? ['igual', ''] : [`${d > 0 ? '+' : '−'}${f(Math.abs(d))}`, !q[3] || poco ? '' : d * q[3] > 0 ? 'up' : 'dn']; };
function mesSheet(k) {
  const M = mesPar(k), t = today(), F = MF.filter(q => M.x[q[0]] != null || M.y[q[0]] != null), J = {up: [], dn: []}; F.forEach(q => { const c = mesDif(q, M.x[q[0]], M.y[q[0]])[1]; if (c && q[0] !== 'din') J[c].push(q[1].toLowerCase().replace('te acuestas a las', 'hora de acostarte').replace('vfc', 'VFC')); });
  const w = weekly(), sm = []; for (let m = mon(k + '-01'); m <= M.b; m = add(m, 7)) if (m >= k + '-01' && m >= '2026-12-28' && add(m, 6) <= t) sm.push(m); const kw = sm.map(m => w.filter(g => g.wk?.[m] === true).length).reduce((a, x) => a + x, 0);
  sheet(`<div class="row sp nw"><button class="btn" data-a="mesv" data-v="${M.p}" aria-label="Mes anterior">←</button><h2>${cap(mesN(k))} ${k.slice(0, 4)}</h2><button class="btn" data-a="mesv" data-v="${mesMas(k, 1)}" ${mesMas(k, 1) > t.slice(0, 7) ? 'disabled style="opacity:.3"' : ''} aria-label="Mes siguiente">→</button></div>${M.entero ? '' : `<p class="mut sm">Hasta hoy: ${plural(M.n, 'día', 'días')}, contra los mismos de ${mesN(M.p)}.</p>`}
  ${J.up.length ? `<p><b>Mejor que ${mesN(M.p)}:</b> ${J.up.join(', ')}.</p>` : ''}${J.dn.length ? `<p><b>Peor:</b> ${J.dn.join(', ')}.</p>` : ''}
  ${F.length ? `<table class="tm vs"><thead><tr><th></th><th>${mesN(k).slice(0, 3)}</th><th>${mesN(M.p).slice(0, 3)}</th><th>cambio</th></tr></thead><tbody>${F.map(q => { const x = M.x[q[0]], y = M.y[q[0]], [d, c] = mesDif(q, x, y); return `<tr><th>${q[1]}</th><td><b>${x == null ? '—' : q[2](x)}</b></td><td>${y == null ? '—' : q[2](y)}</td><td class="${c}">${d}</td></tr>`; }).join('')}</tbody></table>` : '<p>No hay datos de ese mes.</p>'}
  ${M.x.dd != null ? `<p class="sm">El dinero ${M.x.dd >= 0 ? 'ha subido' : 'ha bajado'} ${eur(Math.abs(M.x.dd), 0)} en lo que hay guardado de este mes, contando aportaciones y bolsa.</p>` : ''}${w.length && sm.length ? `<p class="sm">Mínimos semanales cumplidos: ${kw} de ${w.length * sm.length}.</p>` : ''}<p class="mut sm">Una raya quiere decir que Arc no tiene ese dato.</p><button class="btn" data-a="close">Cerrar</button>`);
}
function mesTile() {
  const t = today(), k = +t.slice(8) > 5 ? t.slice(0, 7) : mesMas(t.slice(0, 7), -1), M = mesPar(k), l = ['ent', 'km', 'h', 'pag', 'tar', 'din', 'vfc'].map(i => MF.find(q => q[0] === i)).filter(q => M.x[q[0]] != null).slice(0, 5); if (l.length < 2) return '';
  return `<section class="t z yt mst"><div class="row sp nw"><div class="tt">${cap(mesN(k))}${M.entero ? '' : ', hasta hoy'}</div><button class="lk sm" data-a="mesv" data-v="${k}">Ver el mes entero</button></div><div class="yc">${l.map(q => { const [d, c] = mesDif(q, M.x[q[0]], M.y[q[0]]); return `<button data-a="mesv" data-v="${k}"><b>${q[2](M.x[q[0]])}</b><span>${q[1].toLowerCase().replace('vfc', 'VFC')}</span>${d === '—' ? '' : `<small class="${c}">${d}</small>`}</button>`; }).join('')}</div><p class="mut sm">El cambio es contra ${M.entero ? '' : 'los mismos días de '}${mesN(M.p)}.</p></section>`;
}

/* ---- Qué mueve tu recuperación: lo que haces un día, contra lo que mide el reloj esa noche ---- */
function impacto(y = 'vfc') {
  const B = base(), v = B.v, Y = plano(B, y), su = S.bd['cuerpo-supl'] || {}, c = Math.round(cuantil(v.bed.filter(x => x != null), .5) / 30) * 30, es = (k, f) => v[k].map(x => x == null ? null : +f(x)), diario = f => B.xs.map((d, i) => i === B.xs.length - 1 ? null : f(d));
  const L = [{n: `Acostarte antes de las ${hhmm(c)}`, l: 0, v: es('bed', x => x < c)}, ...(y === 'n' ? [] : [{n: 'Dormir 7 h o más', l: 0, v: es('h', x => x >= 7)}]), {n: 'Entrenar', l: 1, v: v.tr}, {n: '10.000 pasos o más', l: 1, v: es('pasos', x => x >= 10000)}, {n: 'Leer 10 páginas', l: 1, v: es('pag', x => x >= 10)}, {n: 'Cerrar 3 tareas o más', l: 1, v: es('tar', x => x >= 3)}, {n: '45 min de Modo foco', l: 1, v: es('foc', x => x >= 45)}, ...(su.items || []).map(q => ({n: 'Tomar ' + q.t.toLowerCase(), l: 1, v: diario(d => su.on?.[d] ? +!!su.on[d][q.id] : null)})), ...habits().map(h => ({n: h.name, l: 1, v: diario(d => (h.at && d < iso(new Date(h.at))) ? null : +!!marked(h, d))}))];
  const m0 = prom(v[y].filter(x => x != null)); L.forEach(q => { const P = pares(q.v, Y, q.l), a = P.filter(p => p[0]), b = P.filter(p => !p[0]); q.a = a.length; q.b = b.length; if (a.length >= 10 && b.length >= 10 && P.length >= MINP) { q.d = prom(a.map(p => p[1])) - prom(b.map(p => p[1])); q.pc = q.d / m0 * 100; q.p = mide(P).p; } });
  const T = L.filter(q => q.p != null).sort((a, b) => a.p - b.p); let ok = -1; T.forEach((q, i) => { if (q.p <= .05 * (i + 1) / T.length) ok = i; }); T.forEach((q, i) => { q.niv = i <= ok ? 2 : 1; }); return {si: T.sort((a, b) => b.niv - a.niv || Math.abs(b.pc) - Math.abs(a.pc)), no: L.filter(q => q.p == null)};
}
function impactoCard() {
  const y = S.imp || 'vfc', Y = VAR[y], I = impacto(y), bien = y === 'fc' ? -1 : 1, mx = Math.max(4, ...I.si.map(q => Math.abs(q.pc)));
  return `<section class="card"><header><h2>Qué mueve tu recuperación</h2><span>con y sin cada cosa</span></header><div class="chips">${[['vfc', 'Variabilidad'], ['fc', 'Pulso'], ['n', 'Nota de sueño']].map(([k, t]) => `<button class="chip" data-a="imp" data-v="${k}" aria-pressed="${y === k}">${t}</button>`).join('')}</div>${I.si.length ? `<ul class="rl">${I.si.map(q => `<li><button data-a="info" title="${esc(`${q.n}: ${q.a} días sí y ${q.b} no. Diferencia de ${Y.d(q.d)}.`)}"><span class="tx">${esc(q.n)}<small>${q.niv > 1 ? `${Y.s} ${q.d > 0 ? 'sube' : 'baja'} ${Y.d(q.d)}` : `no se nota (${sgn(Math.round(q.pc))}${num(Math.abs(q.pc), 0)} %)`}</small></span><span class="rb" aria-hidden="true"><i class="${q.niv < 2 ? 'q-0' : q.d * bien > 0 ? 'q-a' : 'q-b'}" style="${q.d < 0 ? 'right' : 'left'}:50%;width:${Math.abs(q.pc) / mx * 50}%"></i></span><span class="nv ${NIV[q.niv][1]}">${NIV[q.niv][0]}</span></button></li>`).join('')}</ul>` : '<p>Aún no hay días suficientes.</p>'}${I.no.length ? `<p class="mut sm"><b>Faltan días</b> (mínimo 10 con y 10 sin): ${I.no.map(q => `${esc(q.n.toLowerCase())}, ${q.a} y ${q.b}`).join('; ')}.</p>` : ''}<p class="mut sm">Cada día se compara con lo normal en su mes. Que vayan juntas no prueba que una cause la otra.</p></section>`;
}

/* ---- Acciones ---- */
const GACT = {
  cierre: v => cierreSheet(v), cie: v => cierreHaz(v), horas: v => { S.hh = null; horasSheet(v); },
  hsmin: v => { const [id, n] = v.split('|'); horaSheet(id, +n); }, hsok: v => { const [id, d, h, m] = v.split('|'); ponHora(id, d, +h, +m); closeSheet(); refresh(true); toast(`${diaN(d)}, ${hAt(+h)}–${hAt(+h + +m)}`); }, hsno: () => { save('meta/settings', {horas: false}); closeSheet(); toast('Hecho. Puedes volver a activarlo en Ajustes.'); }, hstog: () => { save('meta/settings', {horas: set().horas === false}); refresh(true); },
  hman: v => { const d = S.hh.d; if (d === today()) { save('tasks/' + v, {date: add(d, 1)}); refresh(true); horasSheet(d); toast('Pasada a mañana'); } else taskSheet(v); },
  hsave: () => { const {d, dur} = S.hh, r = reparto(d, dur); let n = 0; r.L.forEach(q => { if (q.h != null && !q.ses && !q.rep) { ponHora(q.id, d, q.h, q.min); n++; } }); S.hh = null; closeSheet(); refresh(true); toast(`${plural(n, 'tarea con hora', 'tareas con hora')}`); },
  vok: () => { const t = today(); save('days/' + t, {h: {vuelta: true}}); save('meta/vuelta', {d: t}); refresh(true); toast('Hecho. Ya estás de vuelta.'); }, vot: () => { S.vu = (S.vu || 0) + 1; refresh(true); }, vver: () => { save('meta/vuelta', {ver: today()}); refresh(true); }, vfo: () => { const F0 = facil(), t = F0[(S.vu || 0) % F0.length][0]; F = {id: '', t, min: 10}; ACT.fgo(/5 min/.test(t) ? '5' : '10'); },
  prio: v => prioSheet(v), prok: v => { const [m, i] = v.split('|'); save('reviews/' + m, {pr: prios(m).map((x, k) => k === +i ? {...x, ok: !x.ok} : x)}); refresh(true); },
  prsave: v => { const old = prios(v), L = [0, 1, 2].map(i => val('pr-' + i)).filter(Boolean); save('reviews/' + v, {pr: L.map(t => ({t, ok: !!old.find(x => x.t === t)?.ok}))}); closeSheet(); refresh(true); toast(L.length ? 'Guardadas. Salen arriba en el General.' : 'Sin prioridades.'); },
  pridea: (v, e) => { const x = [0, 1, 2].map(i => $('#pr-' + i)).find(q => !q.value.trim()); if (!x) return toast('Ya tienes tres. Borra una para cambiarla.'); x.value = e.textContent; e.remove(); },
  cxa: () => { const n = dec((val('cx-v') || '').replace(/\.(?=\d{3})/g, '')), d = val('cx-d'); if (!(n > 0)) return toast('Pon cuánto.'); if (!d) return toast('Pon la fecha.'); save('meta/camino', {x: {[uid()]: {v: n, d}}}); refresh(true); toast(d > today() ? 'Sumada a la previsión' : 'Apuntada'); }, cxd: v => { save('meta/camino', {x: {[v]: null}}); refresh(true); },
  test: v => { const [k, n] = v.split('|'); save('days/' + today(), {body: {[k]: +n}}); const h = hooper(today()); refresh(true); return h == null ? testSheet() : testListo(); },
  testv: () => hooper(today()) == null ? testSheet() : testListo(), testre: () => testSheet(),
  mol: v => { const [d, z] = v.split('|'), n = ((day(d).mol?.[z] || 0) + 1) % 3, s = !$('#sheet').hidden; save('days/' + d, {mol: {[z]: n}}); refresh(true); if (s) testListo(); },
  molsi: d => { const s = !$('#sheet').hidden, o = {}; molDe(add(d, -1)).forEach(m => { if (day(d).mol?.[m.z] == null) o[m.z] = m.n; }); save('days/' + d, {mol: o}); refresh(true); if (s) testListo(); },
  parx: k => { save('meta/settings', {par: {[k]: today()}}); refresh(true); },
  repv: () => repartoSheetC(), reps: () => { const o = {}; for (const k in GRUPO) { const n = dec(val('rp-' + k) || '0'); if (n == null || n < 0) return toast('Revisa los porcentajes.'); o[k] = n; } const s = Object.values(o).reduce((a, x) => a + x, 0); if (Math.abs(s - 100) > .5) return toast(`Suman ${num(s)}. Tienen que sumar 100.`); save('meta/reparto', {o}); closeSheet(); refresh(true); },
  vozon: v => vozOn(!!v), vozcp: async () => { try { await navigator.clipboard.writeText(S.voz); toast('Enlace copiado'); } catch (e) { toast('No se ha podido copiar. Mantén pulsado el enlace.'); } }, copia: () => copia(),
  acamino: () => { go('inversiones'); $('#camino')?.scrollIntoView({block: 'start'}); }, mesv: v => mesSheet(v), imp: v => { S.imp = v; refresh(true); },
  avman: () => { save('meta/aviso', {man: S.meta.aviso?.man === false, on: true, h: S.meta.aviso?.h || '23:00', tz: Intl.DateTimeFormat().resolvedOptions().timeZone}); refresh(true); }
};
const GCH = {
  repn: e => { const n = dec(e.value.replace(/\.(?=\d{3})/g, '')); if (n > 0) save('meta/reparto', {n}); refresh(true); },
  hsot: e => { const [id, d, m] = e.dataset.v.split('|'); if (!e.value) return; ponHora(id, d, mins(e.value), +m); closeSheet(); refresh(true); toast(`${diaN(d)}, ${e.value}`); },
  hdur: e => { S.hh.dur[e.dataset.v] = +e.value; save('tasks/' + e.dataset.v, {min: +e.value}); horasSheet(S.hh.d); }, diaset: e => { if (!e.value) return; const [a, b] = diaDe(), n = mins(e.value); if (e.dataset.v === 'a' ? n >= b : n <= a) return toast('El día tiene que acabar después de empezar.'); save('meta/settings', {dia: {[e.dataset.v]: e.value}}); if ($('#sheet').hidden) refresh(true); else horasSheet(S.hh.d); },
  cidia: e => e.value && cierreHaz('dia|' + e.dataset.v, e.value), cam: e => { const k = e.dataset.v, n = e.value.trim() === '' ? null : dec(e.value.replace(/\.(?=\d{3})/g, '')); if (n != null && n < 0) return; save('meta/camino', /^\d/.test(k) ? {v: {[k]: n}} : {[k]: n}); refresh(true); },
  avm: e => e.value && save('meta/aviso', {m: e.value, man: true, on: true, h: S.meta.aviso?.h || '23:00', tz: Intl.DateTimeFormat().resolvedOptions().timeZone})
};
