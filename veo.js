/* ---------- «¿Qué veo hoy?»: cómo estás, cuánto tiempo y dos pelis, una ya vista y otra nueva ----------
   El catálogo está en meta/cine.f: {t, o: título original, y, min, w: [1 ligera, 2 intermedia, 3 pesada, 4 de bajón, 5 para llorar; puede llevar varias], p: [plataformas], c: día en que se comprobó, v: ya vista, r: nota 0-10, bn: blanco y negro, m: 'AAAA-MM' si es el clásico de ese mes, q: de qué va, g: ['con…', 'de…'] si sale o dirige alguien de sus favoritos, i: nota de IMDb, l: nota de Letterboxd sobre 5, nd: día de las notas}.
   Lo que entra por films() pasa solo a «ya vista». meta/cinevis.v guarda las que marcas a mano como vistas. */
const VEOW = [[1, 'Ligera', 'No quiero pensar en nada'], [2, 'Intermedia', 'Algo con miga, sin esforzarme'], [3, 'Pesada', 'Estoy fino, aunque sea lenta o dura'], [4, 'De bajón', 'Una que me levante o me dé alegría'], [5, 'Quiero llorar', 'Nostalgia y el paso del tiempo']];
// Tope de cada tramo en minutos, con cinco de margen.
const VEOT = [[96, 'Hora y media'], [125, '2 h'], [155, '2 h y media'], [181, '3 h'], [9999, 'Más de 3 h']];
const veoK = f => lbNorm(f.o || f.t) + (f.y || ''), veoDur = m => `${Math.floor(m / 60)} h${m % 60 ? ' ' + m % 60 + ' min' : ''}`;
const veoHash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991; return h; };
function veoCat() {
  const M = S.meta.cinevis?.v || {}, V = {}; films('vista').forEach(f => { const k = lbNorm(f.t); (V[k] = V[k] || []).push(f); });
  return (S.meta.cine?.f || []).map(f => { const l = [...new Set([lbNorm(f.t), lbNorm(f.o || f.t)])].flatMap(k => V[k] || []).filter(x => !x.y || Math.abs(x.y - f.y) < 2).sort((a, b) => (b.d || '').localeCompare(a.d || '')), k = veoK(f); return {...f, k, man: !f.v && !l.length && !!M[k], vis: !!(f.v || l.length || M[k]), r: l.find(x => x.r)?.r || f.r, d: l[0]?.d}; });
}
/** El tiempo es solo el que tienes libre: vale cualquiera que quepa. El orden cambia cada día, con algo de ventaja para sus favoritos y las de blanco y negro detrás. */
function veoLista(w, i, vis) {
  const t = today(), hi = VEOT[i][0], pos = f => veoHash(t + f.k) * (f.g ? .6 : 1);
  return veoCat().filter(f => f.w.includes(w) && f.min <= hi && f.vis === vis && !(vis && f.d && diff(t, f.d) < 60)).sort((a, b) => !!a.bn - !!b.bn || pos(a) - pos(b));
}
const pieDe = f => `Plataforma comprobada el ${fd(f.c)}${f.nd && (f.i || f.l) ? f.nd === f.c ? ', igual que las notas' : `; notas del ${fd(f.nd)}` : ''}`;
const notasDe = f => f.i || f.l ? `<p class="sm">${[f.i ? `IMDb <b>${num(f.i)}</b>` : '', f.l ? `Letterboxd <b>${num(f.l)}</b> de 5` : ''].filter(Boolean).join(' · ')}</p>` : '';
const veoFila = (f, n) => `<section class="veo"><p class="mut sm">${n}</p>${f ? `<h3>${esc(f.t)}</h3><p class="sm"><b>${veoDur(f.min)}</b> · ${f.p.map(esc).join(', ')}</p>${notasDe(f)}<p>${esc(f.q || '')}</p><p class="mut sm">${[f.g ? cap(f.g.join(' y ')) : '', f.y, f.y < 1990 ? 'clásico' : '', f.bn ? 'en blanco y negro' : '', f.vis && f.r ? `le diste ${estre(f.r)}` : ''].filter(Boolean).join(' · ')}</p><p class="mut sm">${pieDe(f)}</p>${f.vis ? f.man ? `<button class="btn" data-a="veono" data-v="${f.k}">No la he visto</button>` : '' : `<button class="btn" data-a="veosi" data-v="${f.k}">Ya la he visto</button>`}` : '<p>No tengo ninguna así en la selección.</p>'}</section>`;
function veoSheet() {
  const X = S.veo; if (!X) return; const pie = (b = '') => `<div class="row">${b}<button class="btn" data-a="close">Cerrar</button></div>`;
  if (!X.w) return sheet(`<h2>¿Cómo estás?</h2><div class="veoo">${VEOW.map(([k, n, s]) => `<button class="btn" data-a="veow" data-v="${k}"><b>${n}</b><small>${s}</small></button>`).join('')}</div>${pie()}`);
  if (X.i == null) return sheet(`<h2>¿Cuánto tiempo tienes?</h2><div class="veoo">${VEOT.map(([, n], i) => `<button class="btn" data-a="veot" data-v="${i}"><b>${n}</b></button>`).join('')}</div>${pie('<button class="btn" data-a="veob">Atrás</button>')}`);
  const A = veoLista(X.w, X.i, true), B = veoLista(X.w, X.i, false), v = X.v || '', de = (l, k = 0) => l[(X.n + k) % l.length], dos = (l, n) => veoFila(de(l, X.n), n) + (l.length > 1 ? veoFila(de(l, X.n + 1), n) : '');
  sheet(`<h2>Elige una</h2><p class="mut">${VEOW[X.w - 1][1]} · ${VEOT[X.i][1]}</p><div class="chips" role="group" aria-label="Nueva o ya vista">${[['', 'Una de cada'], ['n', 'Nueva'], ['v', 'Ya vista']].map(([k, n]) => `<button class="chip" data-a="veov" data-v="${k}" aria-pressed="${v === k}">${n}</button>`).join('')}</div>${v === 'n' ? dos(B, 'Nueva') : v === 'v' ? dos(A, 'Ya la has visto') : veoFila(de(B), 'Nueva') + veoFila(de(A), 'Ya la has visto')}${pie(`${(v === 'n' ? B.length > 2 : v === 'v' ? A.length > 2 : Math.max(A.length, B.length) > 1) ? '<button class="btn p" data-a="veon">Otras dos</button>' : ''}<button class="btn" data-a="veob">Cambiar</button>`)}`);
}
/** Clásico del mes: el que lleva m = 'AAAA-MM' en el catálogo; si no hay o ya estaba visto antes, uno en color anterior a 2000 que toque por turno. */
function clasico() {
  const M = today().slice(0, 7), l = veoCat().filter(f => f.y < 2000 && !f.bn && (!f.vis || f.d?.startsWith(M))), a = l.find(f => f.m === M) || l.find(f => f.vis && f.d && !f.v); if (a) return a;
  const q = l.filter(f => !f.vis && !(f.m > M)).sort((x, y) => x.y - y.y || x.k.localeCompare(y.k)); return q.length ? q[(+M.slice(0, 4) * 12 + +M.slice(5)) % q.length] : null;
}
const veoPico = (f, n) => `<section class="veo"><p class="mut sm">${n}</p><h3>${esc(f.t)} <small class="mut">${f.y}</small></h3>${f.vis ? `<p class="sm"><b class="up">Visto.</b>${f.r ? ` Le diste ${estre(f.r)}.` : ''}</p>` : `<p class="sm"><b>${veoDur(f.min)}</b> · ${f.p.map(esc).join(', ')}</p>${notasDe(f)}<p>${esc(f.q || '')}</p><p class="mut sm">${pieDe(f)}</p>`}</section>`;
const clasBox = () => { const f = clasico(); return f ? veoPico(f, `Clásico de ${ML[+today().slice(5, 7) - 1]}`) : ''; };
/** Su frase de cada peli, dicha de palabra y guardada desde fuera: meta/cinefrase.v = {título normalizado con lbNorm: frase}. */
const fraseDe = f => { const x = S.meta.cinefrase?.v?.[lbNorm(f.t)] || f.note; return x ? `«${esc(x)}»` : ''; };
const veoBtn = () => S.meta.cine?.f?.length ? '<button class="btn p" data-a="veo">¿Qué veo hoy?</button>' : '';
/** Con cuántas acabarías el año si sigues igual, sin tope. Las dos primeras semanas no dicen nada. */
function proyec(x, Y, [u, us]) {
  const f = parteAno(Y), t = today(); if (!f || f === 1) return ''; if (diff(t, Y + '-01-01') < 14) return `A partir del ${fd(Y + '-01-15')} verás aquí con cuántas acabarías el año.`;
  const n = Math.round(x / f); return `A este ritmo acabarías ${Y} con <b>${n}</b> ${n === 1 ? u : us}.`;
}
const veoVis = (k, v) => { save('meta/cinevis', {v: {[k]: v}}); veoSheet(); };
const VEOACT = {
  veo: () => { S.veo = {n: 0}; veoSheet(); }, veow: v => { S.veo = {w: +v, n: 0}; veoSheet(); }, veot: v => { S.veo = {...S.veo, i: +v, n: 0}; veoSheet(); },
  veob: () => { S.veo = S.veo.i == null ? {n: 0} : {w: S.veo.w, n: 0}; veoSheet(); }, veon: () => { S.veo.n++; veoSheet(); },
  veosi: k => veoVis(k, true), veono: k => veoVis(k, false)
};
/* ---------- País del trimestre: meta/cine.pais = {'AAAA-T': {n: país, k: [títulos del catálogo, en orden]}} ---------- */
const TRIM = ['enero a marzo', 'abril a junio', 'julio a septiembre', 'octubre a diciembre'];
const paisBox = () => {
  const t = today(), q = Math.floor((+t.slice(5, 7) - 1) / 3), P = S.meta.cine?.pais?.[`${t.slice(0, 4)}-${q + 1}`]; if (!P) return '';
  const l = veoCat().filter(f => P.k.includes(f.t)).sort((a, b) => P.k.indexOf(a.t) - P.k.indexOf(b.t)), f = l.find(x => !x.vis); return l.length ? veoPico(f || l[0], `País del trimestre (${TRIM[q]}): ${P.n}`) : '';
};
const mesBox = () => { const a = clasBox(), b = paisBox(); return a + b; };
/* ---------- Estrenos del mes en cines de España: meta/estrenos = {mes, at, f: [{id, d, t, g, q, de, antes: [{t, o, y, v, r, n}]}]}. meta/cineir.v guarda los que quiere ir a ver ---------- */
const antesBox = f => !f.antes ? '' : `<div class="veoa"><p class="sm"><b>${esc(f.de)}</b></p><p class="sm">${f.antes.map(a => { const l = films('vista').filter(x => [lbNorm(a.t), lbNorm(a.o || a.t)].includes(lbNorm(x.t)) && (!x.y || Math.abs(x.y - a.y) < 2)), v = a.v || l.length, r = l.find(x => x.r)?.r || a.r; return `«${esc(a.t)}»${a.y ? ` (${a.y})` : ''}: ${v ? `ya la has visto${r ? `, le diste ${estre(r)}` : ''}.` : 'no consta como vista. Vela antes.'}${a.n ? ' ' + esc(a.n) : ''}`; }).join('<br>')}</p></div>`;
/* meta/estrenos = {mes, at, f: [cines], pl: [{…lo mismo, p: plataforma, u: solo en una fuente}], pend: [no consta en Cinesa; no se ve]} */
function estrCard() {
  const E = S.meta.estrenos, V = S.meta.cineir?.v || {}, t = today(), C = E?.f || [], P = E?.pl || []; if (!C.length && !P.length) return ''; const M = ML[+E.mes.slice(5) - 1], q = [...C, ...P].filter(f => V[f.id]).length, vie = E.mes < t.slice(0, 7) ? 'Esta lista es del mes pasado. ' : '';
  const fila = f => { const b = f.p ? 'Quiero verla' : 'Quiero ir'; return `<li class="estr"><span class="tx">${esc(f.t)}<small>${[f.p ? fd(f.d) : '', f.g, f.p && vistaDe(f) ? 'ya vista' : '', f.antes ? 'viene de otra peli' : '', f.u ? 'sin confirmar: solo en una fuente' : ''].filter(Boolean).map(esc).join(' · ')}</small>${f.q ? `<small>${esc(f.q)}</small>` : ''}</span><button class="chip" data-a="cineir" data-v="${f.id}" aria-pressed="${!!V[f.id]}" aria-label="${b}: ${esc(f.t)}">${b}</button>${V[f.id] ? antesBox(f) : ''}</li>`; };
  const gr = (L, k, n) => [...new Set(L.map(f => f[k]))].map(x => `<h3 class="estd">${n(x)}</h3><ul class="li">${L.filter(f => f[k] === x).map(fila).join('')}</ul>`).join(''), ord = [...C].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0), fin = `Consultado el ${fd(E.at)}, y las fechas pueden cambiar.`;
  return card(`Estrenos de ${M}`, q ? `${q} ${q === 1 ? 'apuntada' : 'apuntadas'}` : `${C.length + P.length}`, plegado('estrenos', 'Ver los estrenos', `${C.length ? plegado('estrcine', `En cines, solo Cinesa (${C.length})`, `<p class="mut sm">${vie}Lo que Cinesa ya tiene en cartelera o anuncia en su web; no todas llegan a todos sus cines. ${fin}</p>${gr(ord, 'd', d => `${cap(DL[dow(d)])} ${fd(d)}`)}`) : ''}${P.length ? plegado('estrplat', `En tus plataformas (${P.length})`, `<p class="mut sm">${vie}Pelis que llegan este mes, también antiguas. ${fin}</p>${gr(P, 'p', esc)}`) : ''}`));
}
/* ---------- Peli de premio: solo con el entreno hecho y leído del reloj. Propone recortar una hora de un bloque de trabajo de hoy; meta/premio.d[día] = {f, tid, b, e0, e1} ---------- */
const duroHoy = () => { const t = today(), A = actsOn(t), p = planWeek(mon(t)).find(s => s.k === 'run' && (s.race || /larga/i.test(s.n)) && s.act?.t.slice(0, 10) === t && s.act.d >= (s.km || 0) * .9); return p?.act || A.find(a => isRun(a.k) && a.d >= 15) || A.find(a => a.s >= 7200) || null; };
const NOTRAB = /entren|corr|marat|gimnas|com(er|ida)|cena|viaj|vuelo|cine|peli|clase|examen|m[eé]dic/i;
function premio() {
  const t = today(), a = duroHoy(); if (!a || !S.meta.cine?.f) return null; const ya = S.meta.premio?.d?.[t]; if (ya) return {a, ya};
  const l = veoCat().filter(f => f.min <= 125 && !f.bn && f.w.some(w => w !== 3) && !(f.d && diff(t, f.d) < 60)).sort((x, y) => x.vis - y.vis || veoHash(t + x.k) - veoHash(t + y.k)), f = l[(S.pn || 0) % l.length]; if (!f) return null;
  const ah = NOW().getHours() * 60 + NOW().getMinutes(), T = tasksOn(t).filter(x => !x.ok && x.time && x.end > x.time), b = T.filter(x => !x.rep && x.date === t && mins(x.end) - mins(x.time) >= 120 && mins(x.end) - 60 >= ah && !NOTRAB.test(x.text)).sort((x, y) => (mins(y.end) - mins(y.time)) - (mins(x.end) - mins(x.time)))[0];
  const i = b ? mins(b.end) - 60 : Math.max(1260, Math.ceil(ah / 30) * 30), z = Math.min(1439, i + f.min), cru = [...T.filter(x => x.id !== b?.id).map(x => [x.text, mins(x.time), mins(x.end)]), ...tasksOn(t).filter(x => !x.ok && x.time && !(x.end > x.time)).map(x => [x.text, mins(x.time), mins(x.time) + 30]), ...gcal().filter(e => e.d === t && e.h).map(e => [e.t, mins(e.h), e.f > e.h ? mins(e.f) : mins(e.h) + 60])].find(x => x[1] < z && x[2] > i);
  return {a, f, n: l.length, b, i, z, cru, tarde: !b && i > 1350};
}
function premioTile() {
  const P = premio(); if (!P || P.ya?.no) return ''; const que = P.a.d ? `${num(P.a.d, 1)} km` : hm(P.a.s / 3600), h = `<div class="tt">Peli de premio</div>`;
  if (P.ya) return `<section class="t f prt">${h}<p>${esc(P.ya.f)}, hoy a las ${P.ya.h}.</p><div class="row"><button class="btn" data-a="premx">Deshacer</button></div></section>`;
  const {f, b, i, z, cru} = P;
  return `<section class="t f prt">${h}<p>Has hecho ${que}. Te has ganado <b>${esc(f.t)}</b>: ${veoDur(f.min)}, en ${f.p.map(esc).join(', ')}.</p>${P.tarde ? '<p class="mut sm">Hoy ya es tarde para ponerla en el calendario.</p>' : `<p class="sm">${b ? `«${esc(b.text)}» acabaría a las ${hAt(i)} en vez de a las ${b.end}, y la peli iría de ${hAt(i)} a ${hAt(z)}.` : `Hoy no tienes un bloque de trabajo que recortar. Iría de ${hAt(i)} a ${hAt(z)}.`}${cru ? ` Ojo: se cruza con «${esc(cru[0])}», a las ${hAt(cru[1])}.` : ''}</p>`}<div class="row">${P.tarde ? '' : '<button class="btn p" data-a="premok">Ponerla</button>'}${P.n > 1 ? '<button class="btn" data-a="premo">Otra peli</button>' : ''}<button class="btn" data-a="premno">Hoy no</button></div></section>`;
}
Object.assign(VEOACT, {
  veov: v => { S.veo = {...S.veo, v, n: 0}; veoSheet(); },
  cineir: id => { const v = !S.meta.cineir?.v?.[id]; save('meta/cineir', {v: {[id]: v}}); refresh(true); const f = [...(S.meta.estrenos?.f || []), ...(S.meta.estrenos?.pl || [])].find(x => x.id === id); toast(v ? f?.antes ? 'Apuntada. Mira debajo qué ver antes.' : 'Apuntada.' : 'Quitada.'); },
  premo: () => { S.pn = (S.pn || 0) + 1; refresh(true); }, premno: () => { save('meta/premio', {d: {[today()]: {no: true}}}); refresh(true); },
  premok: () => {
    const P = premio(); if (!P?.f || P.tarde) return; const t = today(), tid = uid(), h = hAt(P.i);
    save('tasks/' + tid, {text: 'Peli: ' + P.f.t, date: t, time: h, end: hAt(P.z), rep: null, top: false, done: false, from: t, at: NOW().getTime()}); if (P.b) save('tasks/' + P.b.id, {end: h});
    save('meta/premio', {d: {[t]: {f: P.f.t, h, tid, b: P.b?.id || null, e0: P.b?.end || null, e1: P.b ? h : null}}}); refresh(true); toast('Puesta en el calendario de hoy.');
  },
  premx: () => { const t = today(), x = S.meta.premio?.d?.[t]; if (!x) return; if (x.b && S.tasks[x.b]?.end === x.e1) save('tasks/' + x.b, {end: x.e0}); if (S.tasks[x.tid]) drop('tasks/' + x.tid); save('meta/premio', {d: {[t]: null}}); refresh(true); toast('Deshecho.'); }
});
