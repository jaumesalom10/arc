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
// El TFG solo cuenta de febrero a mayo; el dinero tiene su propio camino.
const parada = (g, d) => /dinero/.test(areaDe(g)) || (/estudios/.test(areaDe(g)) && !(+d.slice(5, 7) >= 2 && +d.slice(5, 7) <= 5));
function ultimo(g) {
  const t = today(), A = areaDe(g), L = [];
  deMeta(g.id).forEach(x => { if (x.done) L.push(x.doneOn || x.date); for (const d in x.on || {}) if (x.on[d]) L.push(d); });
  (g.steps || []).forEach(s => { if (s.ok && s.on) L.push(s.on); });
  for (const m in g.wk || {}) if (g.wk[m] === true) L.push(add(m, 6) < t ? add(m, 6) : t);
  for (const d in S.days) { const x = S.days[d]; if (x.fo?.[g.id] || (/ingles/.test(A) && x.h?.ingles) || (/estudios/.test(A) && x.h?.tfg)) L.push(d); }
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
const minLinea = (g, m) => { const a = minAuto(g, m); return a ? `<p class="mut sm">Llevas ${num(a.n, 0)} de ${a.k} ${a.u}. ${a.n >= a.k ? 'Marcado solo.' : 'Se marca solo al llegar.'}</p>` : ''; };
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
  <ul class="ci">${C.l.map(t => `<li><b>${esc(t.text)}</b>${t.date && t.date < C.d ? `<small class="mut">desde el ${fd(t.date)}</small>` : t.rep ? '<small class="mut">se repite</small>' : ''}${C.h[t.id] ? hecho(t.id) : `<div class="chips">${b('ok', t.id, 'Hecha')}${t.rep ? '' : b('man', t.id, 'Mañana') + `<label class="chip dt">Otro día<input type="date" min="${man}" data-c="cidia" data-v="${t.id}" aria-label="Otro día para ${esc(t.text)}"></label>` + b('va', t.id, 'La estoy haciendo') + b('del', t.id, 'Borrar', 'dn')}</div>`}</li>`).join('')}${C.ses.map(s => `<li><b>${esc(s.n)}</b><small class="mut">entreno del plan</small>${C.h[s.key] ? hecho(s.key) : `<div class="chips">${b('sok', s.key, 'Hecho')}${b('sman', s.key, 'Mañana')}</div>`}</li>`).join('')}</ul>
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
  return cabeAviso() + (n > 2 ? `<div class="avz"><p><b>${n} atrasadas.</b> Decide qué haces con cada una.</p><button class="btn" data-a="cierre" data-v="atras">Repasar</button></div>` : (h >= 21 || h < 5) && l ? '<div class="row"><button class="btn" data-a="cierre" data-v="dia">Cerrar el día</button></div>' : '');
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

/* ---- Camino del dinero ---- */
function camino() {
  const g = goals().find(x => /dinero/.test(areaDe(x)) && !x.done), V = Object.entries(S.meta.valor?.d || {}).sort(), K = S.meta.camino || {}, t = today(); if (!g || !V.length) return null;
  const meta = +(g.name.match(/(\d{1,3}(?:\.\d{3})+|\d{4,})\s*€/)?.[1] || '10000').replace(/\./g, ''), otro = K.otro || 0, ya = V.at(-1)[1] + otro, mes = K.mes ?? 100, fin = g.due || t.slice(0, 4) + '-12-31', Y = fin.slice(0, 4);
  const ult = k => iso(new Date(+k.slice(0, 4), +k.slice(5), 0, 12)), M = []; for (let d = new Date(+t.slice(0, 4), +t.slice(5, 7), 1, 12); iso(d) <= fin; d.setMonth(d.getMonth() + 1)) M.push(iso(d));
  const ver = ['06', '07', '08', '09'].map(m => Y + '-' + m).filter(k => ult(k) > t && ult(k) <= fin).map(k => ({k, v: K.v?.[k] ?? null})), fijo = mes * M.length, sv = ver.reduce((a, x) => a + (x.v || 0), 0), total = ya + fijo + sv, falta = Math.max(0, meta - total), libres = ver.filter(x => x.v == null).length;
  return {g, V, meta, otro, ya, mes, fin, M, ver, ult, fijo, sv, total, falta, libres};
}
function caminoFrase(c) {
  const e = n => eur(n, 0); if (c.ya >= c.meta) return `Ya has llegado a ${e(c.meta)}.`;
  return c.falta < 1 ? `<b>Así llegas a ${e(c.total)}</b> el ${fd(c.fin)}, sin contar lo que suba o baje la bolsa.` : `Con ${e(c.mes)} al mes${c.sv ? ` y ${e(c.sv)} del verano` : ''} llegas a ${e(c.total)}. <b>Faltan ${e(c.falta)}</b>${c.libres ? `, que tienen que salir del verano: ${e(Math.ceil(c.falta / c.libres))} en cada mes sin cifra (${c.libres}).` : '. Sube la aportación mensual o lo que apartas en verano.'}`;
}
function caminoCard() {
  const c = camino(); if (!c) return ''; const t = today(), xs = [], v = []; let a = c.ya; const H = Object.fromEntries(c.V);
  let last = null; for (let d = c.V[0][0]; d <= c.fin && xs.length < 800; d = add(d, 1)) { xs.push(d); if (d <= t) { last = H[d] ?? last; v.push(last + c.otro); } else { if (c.M.includes(d)) a += c.mes; const s = c.ver.find(x => c.ult(x.k) === d); if (s) a += s.v || 0; v.push(a); } }
  const hoy = xs.indexOf(t);
  return `<section class="card" id="camino"><header><h2>Camino a ${eur(c.meta, 0)}</h2><span>hasta el ${fd(c.fin)} de ${c.fin.slice(0, 4)}</span></header><div class="facts f3"><div><b>${eur(c.ya, 0)}</b><span>ahora</span></div><div><b>${eur(c.total, 0)}</b><span>previsto</span></div><div><b class="${c.falta >= 1 ? 'dn' : 'up'}">${eur(c.falta, 0)}</b><span>por cubrir</span></div></div><p>${caminoFrase(c)}</p>
  ${hoy >= 0 && hoy < xs.length - 1 ? leyenda([['q-a', 'Tu dinero'], ['q-a pv', 'Previsto'], ['q-c', 'Meta']]) + graf('camino', {xs, s: [{n: 'Dinero', v, c: 'q-a', d: hoy}, {n: 'Meta', v: xs.map(() => c.meta), c: 'q-c'}], hoy, h: 170, fy: x => eur(x, 0), marca: [[hoy, 'hoy']], lab: 'Dinero hasta hoy y previsión hasta la meta'}) : ''}
  <h3>Lo que apartas</h3><div class="g2"><label>Cada mes, fijo<input inputmode="decimal" data-c="cam" data-v="mes" value="${c.mes}"></label>${c.ver.map(x => `<label>${cap(ML[+x.k.slice(5) - 1])}, del sueldo<input inputmode="decimal" data-c="cam" data-v="${x.k}" value="${x.v ?? ''}" placeholder="sin poner"></label>`).join('')}<label>Dinero que no sale en tu hoja<input inputmode="decimal" data-c="cam" data-v="otro" value="${c.otro || ''}" placeholder="0"></label></div><p class="mut sm">Lo del verano se suma al fijo. Cuando sepas el sueldo, pon aquí cuánto vas a apartar cada mes. No cuento con que la bolsa suba.</p></section>`;
}
const caminoMini = g => { const c = /dinero/.test(areaDe(g)) && camino(); return c ? `<div class="st" style="gap:6px"><div class="bar"><i style="width:${Math.min(100, c.ya / c.meta * 100)}%"></i></div><p class="sm">${eur(c.ya, 0)} de ${eur(c.meta, 0)}. ${caminoFrase(c)}</p><button class="lk sm" data-a="acamino" style="justify-self:start">Ver el camino</button></div>` : ''; };

/* ---- El mes en cifras, contra el anterior ---- */
function hechas() { const H = {}; Object.values(S.tasks).forEach(t => { const d = t.done && (t.doneOn || t.date); if (d) H[d] = (H[d] || 0) + 1; for (const k in t.on || {}) if (t.on[k]) H[k] = (H[k] || 0) + 1; }); return H; }
function mesDatos(a, b) {
  const ds = []; for (let d = a; d <= b; d = add(d, 1)) ds.push(d); const A = acts().filter(x => x.t.slice(0, 10) >= a && x.t.slice(0, 10) <= b), a0 = acts().at(-1)?.t.slice(0, 10), H = hechas(), h0 = Object.keys(H).sort()[0], r0 = S.ra ? S.ra.sessions.map(s => s.date).sort()[0] : Object.keys(S.days).filter(d => S.days[d].read).sort()[0], f0 = Object.keys(S.days).filter(d => S.days[d].focus).sort()[0], F0 = films('vista').filter(f => f.d), sum = f => ds.reduce((s, d) => s + (f(d) || 0), 0), med = k => { const l = ds.map(d => k === 'bed' ? move(d).bed && noche(move(d).bed) : move(d)[k]).filter(x => x != null); return l.length >= Math.min(5, ds.length / 2) ? prom(l) : null; }, V = Object.entries(S.meta.valor?.d || {}).sort(), vf = V.filter(x => x[0] <= b).at(-1), vi = V.filter(x => x[0] < a).at(-1) || V.find(x => x[0] >= a && x[0] <= b);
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
  acamino: () => { go('inversiones'); $('#camino')?.scrollIntoView({block: 'start'}); }, mesv: v => mesSheet(v), imp: v => { S.imp = v; refresh(true); },
  avman: () => { save('meta/aviso', {man: S.meta.aviso?.man === false, on: true, h: S.meta.aviso?.h || '23:00', tz: Intl.DateTimeFormat().resolvedOptions().timeZone}); refresh(true); }
};
const GCH = {
  hsot: e => { const [id, d, m] = e.dataset.v.split('|'); if (!e.value) return; ponHora(id, d, mins(e.value), +m); closeSheet(); refresh(true); toast(`${diaN(d)}, ${e.value}`); },
  hdur: e => { S.hh.dur[e.dataset.v] = +e.value; save('tasks/' + e.dataset.v, {min: +e.value}); horasSheet(S.hh.d); }, diaset: e => { if (!e.value) return; const [a, b] = diaDe(), n = mins(e.value); if (e.dataset.v === 'a' ? n >= b : n <= a) return toast('El día tiene que acabar después de empezar.'); save('meta/settings', {dia: {[e.dataset.v]: e.value}}); if ($('#sheet').hidden) refresh(true); else horasSheet(S.hh.d); },
  cidia: e => e.value && cierreHaz('dia|' + e.dataset.v, e.value), cam: e => { const k = e.dataset.v, n = e.value.trim() === '' ? null : dec(e.value.replace(/\.(?=\d{3})/g, '')); if (n != null && n < 0) return; save('meta/camino', /^\d/.test(k) ? {v: {[k]: n}} : {[k]: n}); refresh(true); },
  avm: e => e.value && save('meta/aviso', {m: e.value, man: true, on: true, h: S.meta.aviso?.h || '23:00', tz: Intl.DateTimeFormat().resolvedOptions().timeZone})
};
