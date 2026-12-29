'use strict';
/* ---------- Dolor de cabeza: un toque con el test de la mañana y otro al cerrar el día ----------
   days.<día>.cab = {n: 0 no, 1 un poco, 2 mucho; m: {idMedicina: tomas}; no: true si no tomó nada;
     t: [desde, hasta], tramos del día (0 mañana, 1 mediodía, 2 tarde, 3 noche); ini: true si no empezó por la mañana;
     fin: true si, con el día acabado, sigue siendo que no}
   Los primeros apuntes guardaban m con true: vale por una toma.
   meta/cabeza = {meds: {id: {n, o}}, trat: {id: {n, a, b}}}  a y b, primera y última noche con el tratamiento.
   Los nombres y las fechas viven solo en los datos de la persona: aquí no se escribe ninguno.
   Solo describe. No diagnostica, no aconseja y no dice que algo sea la causa. */
const CABN = ['No', 'Un poco', 'Mucho'], cabDe = d => day(d).cab || {};
const cabLista = k => Object.entries(S.meta.cabeza?.[k] || {}).filter(([, x]) => x?.n).map(([id, x]) => ({id, ...x})).sort((a, b) => (a.o ?? 99) - (b.o ?? 99) || (a.a || '').localeCompare(b.a || ''));
const cabMeds = () => cabLista('meds'), cabK = (d, id) => +(cabDe(d).m?.[id] || 0), cabTomo = d => cabDe(d).n > 0 ? cabMeds().map(m => ({...m, k: cabK(d, m.id)})).filter(m => m.k > 0) : [];
const cabTomas = l => juntaY(l.map(m => m.n + (m.k > 1 ? ` ×${m.k}` : ''))), cabSuma = l => l.reduce((a, m) => a + m.k, 0);
const cabT = c => c.n > 0 && c.t?.[1] != null ? c.t : null;
const CABT = [['mañana', 'por la mañana'], ['mediodía', 'al mediodía'], ['tarde', 'por la tarde'], ['noche', 'por la noche']], CABH = ['Solo por la mañana', 'Hasta el mediodía', 'Hasta la tarde', 'Todo el día'], cabArt = i => (i === 1 ? 'el ' : 'la ') + CABT[i][0];
const cabCuando = c => { const t = cabT(c); return !t ? '' : t[0] === 0 ? CABH[t[1]].toLowerCase() : t[0] === t[1] ? `solo ${CABT[t[0]][1]}` : `desde ${cabArt(t[0])} hasta ${cabArt(t[1])}`; };
// Lo que falta por contar de un día ya acabado.
const cabFalta = d => { const c = cabDe(d); return c.n == null || (c.n > 0 ? !cabT(c) || !c.no && !cabTomo(d).length : !c.fin); };
const cabToca = () => { const h = NOW().getHours(); return (h >= 21 || h < 5) && !!S.meta.cabeza && cabFalta(diaCierre()); };
// El aviso de la noche abre el calendario si no queda nada pendiente: ahí, una vez, pasa antes por la pregunta.
const cabLlega = h => { if (h !== 'calendario' || S.cabVisto === today() || !cabToca()) return h; S.cabVisto = today(); return 'cierre'; };

/** Preguntas de un día. am: es por la mañana, así que aún no se pregunta cuánto ha durado. */
function cabPide(d, am) {
  const c = cabDe(d), M = cabMeds(), A = am ? '|a' : '', ch = (a, v, t, on, cl = 'm0') => `<button class="chip ${cl}" data-a="${a}" data-v="${v}" aria-pressed="${!!on}">${t}</button>`;
  if (!am && c.n === 0 && !c.fin) return `<p class="sm">Por la mañana dijiste que no. ¿Te empezó después?</p><div class="chips mol">${ch('cabfin', d, 'No')}${ch('cabini', d + '|1', 'Sí, un poco')}${ch('cabini', d + '|2', 'Sí, mucho')}</div>`;
  const L = cabTomo(d), s = cabSuma(L), t = c.t || [];
  const dur = am || !(c.n > 0) ? '' : c.ini ? `<p class="sm">¿Desde cuándo?</p><div class="chips mol">${[1, 2, 3].map(i => ch('cabt0', `${d}|${i}`, cap(CABT[i][0]), t[0] === i)).join('')}</div>${t[0] > 0 && t[0] < 3 ? `<p class="sm">¿Hasta cuándo?</p><div class="chips mol">${[1, 2, 3].filter(i => i >= t[0]).map(i => ch('cabt1', `${d}|${i}`, cap(CABT[i][0]), t[1] === i)).join('')}</div>` : ''}<button class="lk sm" data-a="cabcam" data-v="${d}" style="justify-self:start">Me dolía ya por la mañana</button>`
    : `<p class="sm">¿Cuánto te duró?</p><div class="chips mol">${CABH.map((x, i) => ch('cabt1', `${d}|${i}`, x, t[0] === 0 && t[1] === i)).join('')}</div><button class="lk sm" data-a="cabcam" data-v="${d}" style="justify-self:start">Empezó más tarde</button>`;
  return `<div class="chips mol">${CABN.map((x, i) => ch('cab', `${d}|${i}${A}`, x, c.n === i, 'm' + (c.n === i ? i : 0))).join('')}</div>${dur}
  ${c.n > 0 ? `<p class="sm">¿Qué tomaste? <span class="mut">${am ? 'Un toque por cada toma. Lo que falte, esta noche o mañana.' : 'Un toque por cada toma.'}</span></p><div class="chips mol">${M.map(m => { const k = cabK(d, m.id), n = esc(m.n); return k ? `<span class="dos"><button data-a="cabq" data-v="${d}|${m.id}" aria-label="Quitar una toma de ${n}">−</button><button data-a="cabm" data-v="${d}|${m.id}" aria-label="${n}, ${plural(k, 'toma', 'tomas')}. Añadir otra">${n} <b>×${k}</b></button></span>` : ch('cabm', `${d}|${m.id}`, n); }).join('')}${ch('cabno', d, 'Nada', c.no)}<button class="chip" data-a="cabotra" data-v="${d}" aria-label="Añadir otra medicina">+ Otra</button></div>
  ${s > 1 ? `<p class="sm"><b>${s} tomas en total.</b></p>` : ''}
  ${S.cabOtra === d ? `<div class="row nw"><input id="cab-n" data-k data-enter="cabadd" data-v="${d}" placeholder="Nombre" aria-label="Nombre de la medicina" autocomplete="off"><button class="btn p" data-a="cabadd" data-v="${d}" style="flex:none">Añadir</button></div>` : ''}` : ''}`;
}
// En la hoja de la mañana: lo de hoy y, si quedó algo sin contar, lo de ayer.
function cabHoja() {
  const t = today(), y = add(t, -1), ver = S.cabAyer === t || cabFalta(y);
  if (ver) S.cabAyer = t;
  return `<div class="st" style="gap:10px"><h2>¿Te duele la cabeza?</h2>${cabPide(t, true)}</div>${ver ? `<div class="st" style="gap:10px"><b>¿Y ayer, en todo el día?</b>${cabPide(y)}</div>` : `<button class="lk sm" data-a="cabay" style="justify-self:start">Cambiar lo de ayer</button>`}`;
}
// En «Cerrar el día».
const cabCierre = d => `<div class="st cbn" style="gap:10px"><h3>¿Te ha dolido la cabeza hoy?</h3>${cabPide(d)}</div>`;

/* ---- Cuentas ---- */
const cabMedia = l => { l = l.filter(x => x != null); return l.length >= 3 ? l.reduce((a, x) => a + x, 0) / l.length : null; };
const cabRango = (a, b) => { const l = []; for (let d = a; d <= b && l.length < 800; d = add(d, 1)) l.push(d); return l; };
const cabPrimero = () => Object.keys(S.days).filter(d => cabDe(d).n != null).sort()[0];
const cabDias = n => { const t = today(), p = cabPrimero(), a = add(t, 1 - n); return p ? cabRango(p > a ? p : a, t).filter(d => cabDe(d).n != null) : []; };
const cabCol = (n, l) => ({n, l, h: cabMedia(l.map(slept)), fc: cabMedia(l.map(d => rest(d).fc)), vfc: cabMedia(l.map(d => rest(d).vfc)), ap: l.filter(d => cabDe(d).n != null).length, du: l.filter(d => cabDe(d).n > 0).length});
const CABF = [['h', 'Sueño', hm], ['fc', 'Pulso en reposo', x => `${num(x, 0)} ppm`], ['vfc', 'Variabilidad', x => `${num(x, 0)} ms`]];
// La mañana del día d habla de la noche anterior: con la última noche en b, la última mañana «con» es b + 1.
function cabTrat(x) {
  const t = today(), a1 = add(x.a, 1), fin = x.b && add(x.b, 1) < t ? add(x.b, 1) : t, C = [cabCol('28 días antes', cabRango(add(a1, -28), add(a1, -1))), cabCol('Tomándolo', cabRango(a1, fin))];
  if (x.b && add(x.b, 2) <= t) C.push(cabCol('Después', cabRango(add(x.b, 2), t))); return C;
}
const cabVs = () => { const l = cabDias(90), a = l.filter(d => cabDe(d).n > 0), b = l.filter(d => cabDe(d).n === 0); return {a, b, C: a.length >= 5 && b.length >= 5 ? [cabCol('Con dolor', a), cabCol('Sin dolor', b)] : null}; };
const cabFilas = (C, dolor) => [...CABF.map(([k, n, f]) => [n, ...C.map(c => c[k] == null ? '–' : f(c[k]))]), ...(dolor && C.some(c => c.ap) ? [['Días con dolor', ...C.map(c => c.ap ? `${c.du} de ${c.ap}` : '–')]] : [])];
const cabTabla = (C, dolor) => `<div class="scroll"><table class="cbt"><thead><tr><th></th>${C.map(c => `<th scope="col">${c.n}<small>${plural(c.l.length, 'día', 'días')}</small></th>`).join('')}</tr></thead><tbody>${cabFilas(C, dolor).map(([n, ...v]) => `<tr><th scope="row">${n}</th>${v.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
function cabMeses() {
  const M = cabMeds(), g = {}; cabDias(180).forEach(d => (g[d.slice(0, 7)] = g[d.slice(0, 7)] || []).push(d));
  return Object.entries(g).sort((a, b) => b[0].localeCompare(a[0])).map(([k, l]) => ({t: `${cap(ML[+k.slice(5) - 1])} ${k.slice(0, 4)}`, ap: l.length, du: l.filter(d => cabDe(d).n > 0).length, mu: l.filter(d => cabDe(d).n === 2).length, med: M.map(m => { const k = l.map(d => cabTomo(d).find(x => x.id === m.id)?.k || 0).filter(Boolean); return [m.n, k.length, k.reduce((a, x) => a + x, 0)]; }).filter(x => x[1]), cu: Object.entries(l.map(d => cabCuando(cabDe(d))).filter(Boolean).reduce((o, x) => ({...o, [x]: (o[x] || 0) + 1}), {})).sort((a, b) => b[1] - a[1]), dos: l.filter(d => cabTomo(d).length > 1).length}));
}
const cabMes = m => `${m.du} con dolor de ${plural(m.ap, 'día apuntado', 'días apuntados')}${m.mu ? `, ${m.mu} de ellos fuerte` : ''}.${m.cu.length ? ` Cuánto duró: ${m.cu.map(([t, k]) => `${t}, ${plural(k, 'día', 'días')}`).join('; ')}.` : ''}`;
const cabMed = m => [...m.med.map(([n, k, s]) => `${n}, ${plural(s, 'toma', 'tomas')} en ${plural(k, 'día', 'días')}`), ...(m.dos ? [`más de una el mismo día, ${plural(m.dos, 'día', 'días')}`] : [])].join('; ');
const cabFechas = x => `desde la noche del ${fd(x.a)}${x.b ? ` hasta la del ${fd(x.b)}` : ''}`;
const CABOJO = 'Que dos cosas coincidan no quiere decir que una cause la otra.';

/* ---- Tarjeta de Cuerpo ---- */
function cabCuad() {
  const t = today(), p = cabPrimero(); if (!p) return ''; const a = [mon(p), add(mon(t), -28)].sort()[1];
  return `<div class="cbc">${DS.map(x => `<span>${x[0]}</span>`).join('')}${cabRango(a, t).map(d => { const c = cabDe(d), m = cabTomo(d); return `<button class="${c.n == null ? 'v' : 'n' + c.n}" data-a="cabdia" data-v="${d}" ${d === cday() ? 'aria-current="date"' : ''} aria-label="${fd(d)}: ${c.n == null ? 'sin apuntar' : c.n ? `dolor, ${CABN[c.n].toLowerCase()}${cabT(c) ? ', ' + cabCuando(c) : ''}` : 'sin dolor'}${m.length ? `, ${esc(cabTomas(m))}` : ''}">${D(d).getDate()}${m.length ? '<i></i>' : ''}</button>`; }).join('')}</div><p class="mut sm">Amarillo, un poco. Rojo, mucho. El punto, que tomaste algo. Toca un día para cambiarlo.</p>`;
}
function cabCard(t) {
  const l = cabDias(30), du = l.filter(d => cabDe(d).n > 0).length, tm = cabMeds().map(m => ({...m, k: l.reduce((a, d) => a + (cabTomo(d).find(x => x.id === m.id)?.k || 0), 0)})).filter(m => m.k), h = NOW().getHours(), am = t === today() && h >= 5 && h < 21;
  return card('Dolor de cabeza', l.length ? `${du} de ${plural(l.length, 'día', 'días')}` : 'un toque al día', `${cabPide(t, am)}${tm.length ? `<p class="sm"><b>Lo que has tomado en 30 días:</b> ${esc(juntaY(tm.map(m => `${m.k} de ${m.n}`)))}.</p>` : ''}${cabCuad()}<button class="btn" data-a="cabinf" style="justify-self:start">Comparar y enseñar al médico</button>`);
}

/* ---- Resumen para la consulta ---- */
function cabSheet() {
  const T = cabLista('trat').filter(x => x.a), V = cabVs(), M = cabMeses(), L = cabDias(90).filter(d => cabDe(d).n > 0).reverse(), t = today(), xs = cabRango(add(t, -59), t), R = xs.map(rest);
  const g = graf('cabeza', {xs, s: [{n: 'Variabilidad, ms', v: R.map(r => r.vfc), c: 'q-a'}, {n: 'Pulso en reposo, ppm', v: R.map(r => r.fc), c: 'q-c'}], fy: x => num(x, 0), marca: T.flatMap(x => [[xs.indexOf(x.a), 'empieza'], [x.b ? xs.indexOf(x.b) : -1, 'última']]).filter(([i]) => i >= 0), lab: 'Variabilidad y pulso en reposo, 60 días'});
  sheet(`<h2>Dolor de cabeza</h2>
  ${M.length ? M.map(m => `<div class="st" style="gap:4px"><b>${m.t}</b><p>${cabMes(m)}</p>${m.med.length ? `<p class="mut sm">${esc(cap(cabMed(m)))}.</p>` : ''}</div>`).join('') : '<p class="mut">Aún no hay días apuntados. Con un toque cada mañana, aquí saldrá el recuento por meses.</p>'}
  <h3>Días con dolor y sin dolor</h3>${V.C ? cabTabla(V.C) : `<p class="mut">Hacen falta 5 días de cada para compararlos. Llevas ${V.a.length} con dolor y ${V.b.length} sin dolor.</p>`}
  ${T.map(x => `<h3>${esc(x.n)}</h3><p class="mut sm">${cap(cabFechas(x))}.</p>${cabTabla(cabTrat(x), true)}<details><summary class="sm">Cambiar fechas</summary><div class="g2" style="margin-top:10px"><label>Primera noche<input type="date" data-c="cabt" data-v="${x.id}|a" value="${x.a}" max="${t}"></label><label>Última noche<input type="date" data-c="cabt" data-v="${x.id}|b" value="${x.b || ''}" max="${t}"></label></div></details>`).join('')}
  ${g ? `<h3>Últimos 60 días</h3>${leyenda([['q-a', 'Variabilidad'], ['q-c', 'Pulso en reposo']])}${g}` : ''}
  ${L.length ? `<h3>Días con dolor</h3><ul class="li">${L.map(d => `<li><span class="tx">${cap(DL[dow(d)])} ${fd(d)}<small>${CABN[cabDe(d).n]}${cabT(cabDe(d)) ? ', ' + cabCuando(cabDe(d)) : ''}${cabTomo(d).length ? `. ${esc(cabTomas(cabTomo(d)))}` : cabDe(d).no ? '. No tomé nada' : ''}</small></span></li>`).join('')}</ul>` : ''}
  <p class="mut sm">${CABOJO} Sueño, pulso y variabilidad salen de tus relojes; el resto, de lo que apuntas.</p>
  <div class="row"><button class="btn p" data-a="cabenv">Compartir</button><button class="btn" data-a="close">Cerrar</button></div>`);
}
function cabTexto() {
  const T = cabLista('trat').filter(x => x.a), V = cabVs(), L = cabDias(90).filter(d => cabDe(d).n > 0), tab = (C, dolor) => { const F = cabFilas(C, dolor); return C.map((c, i) => `- ${c.n} (${plural(c.l.length, 'día', 'días')}): ${F.map(f => `${f[0].toLowerCase()} ${f[i + 1]}`).join(', ')}`).join('\n'); };
  return [`Dolor de cabeza, resumen del ${fd(today())} de ${today().slice(0, 4)}`,
    ...cabMeses().map(m => `${m.t}: ${cabMes(m)}${m.med.length ? ` Tomé: ${cabMed(m)}.` : ''}`),
    ...(V.C ? [`Días con dolor y sin dolor (medias)\n${tab(V.C)}`] : []), ...T.map(x => `${x.n}, ${cabFechas(x)} (medias)\n${tab(cabTrat(x), true)}`),
    ...(L.length ? [`Días con dolor\n${L.map(d => `- ${fd(d)}: ${CABN[cabDe(d).n].toLowerCase()}${cabT(cabDe(d)) ? ', ' + cabCuando(cabDe(d)) : ''}${cabTomo(d).length ? `; ${cabTomas(cabTomo(d))}` : cabDe(d).no ? '; no tomé nada' : ''}`).join('\n')}`] : []),
    `Sueño, pulso y variabilidad son de mis relojes; el resto lo apunto yo. ${CABOJO}`].join('\n\n');
}

/* ---- Acciones ---- */
const cabPinta = () => { const cierre = $('#panel .cbn'), s = !$('#sheet').hidden; refresh(true); if (s) cierre ? cierreSheet() : testListo(); }, cabPon = (d, x) => { save('days/' + d, {cab: x}); cabPinta(); };
const CABACT = {
  cab: v => { const [d, n, am] = v.split('|'), c = cabDe(d), q = c.n === +n; S.cabOtra = null; cabPon(d, q ? {n: null, fin: null} : +n ? {n: +n, fin: null} : {n: 0, fin: am ? null : true, t: null, ini: null}); },
  cabfin: d => cabPon(d, {fin: true}), cabini: v => { const [d, n] = v.split('|'); cabPon(d, {n: +n, ini: true, t: null, fin: null}); },
  cabcam: d => cabPon(d, {ini: !cabDe(d).ini, t: null}),
  cabt0: v => { const [d, a] = v.split('|'), b = cabDe(d).t?.[1]; cabPon(d, {t: [+a, +a === 3 ? 3 : b >= +a ? b : null]}); }, cabt1: v => { const [d, b] = v.split('|'), c = cabDe(d); cabPon(d, {t: [c.ini ? c.t?.[0] ?? +b : 0, +b]}); },
  cabm: v => { const [d, id] = v.split('|'); cabPon(d, {m: {[id]: cabK(d, id) + 1}, no: false}); }, cabq: v => { const [d, id] = v.split('|'); cabPon(d, {m: {[id]: Math.max(0, cabK(d, id) - 1)}}); },
  cabno: d => cabPon(d, {no: !cabDe(d).no, m: Object.fromEntries(cabMeds().map(m => [m.id, 0]))}),
  cabotra: d => { S.cabOtra = S.cabOtra === d ? null : d; cabPinta(); $('#cab-n')?.focus(); },
  cabadd: d => { const n = val('cab-n'); if (!n) return toast('Pon el nombre.'); const ya = cabMeds().find(m => llano(m.n) === llano(n)), id = ya?.id || uid(); if (!ya) save('meta/cabeza', {meds: {[id]: {n: cap(n), o: cabMeds().length}}}); S.cabOtra = null; S.draft['cab-n'] = ''; cabPon(d, {m: {[id]: cabK(d, id) + 1}, no: false}); },
  cabay: () => { S.cabAyer = today(); testListo(); },
  cabdia: d => { S.cday = d < today() ? d : null; refresh(true); }, cabinf: () => cabSheet(),
  cabenv: async () => { const text = cabTexto(); try { if (navigator.share) await navigator.share({title: 'Dolor de cabeza', text}); else { await navigator.clipboard.writeText(text); toast('Resumen copiado'); } } catch (e) { if (e?.name !== 'AbortError') toast('No se ha podido compartir.'); } }
};
const CABCH = {cabt: e => { const [id, k] = e.dataset.v.split('|'), x = S.meta.cabeza?.trat?.[id] || {}, n = {...x, [k]: e.value || null}; if (!n.a) return toast('Pon la primera noche.'); if (n.b && n.b < n.a) return toast('La última noche no puede ser antes que la primera.'); save('meta/cabeza', {trat: {[id]: {[k]: n[k]}}}); refresh(true); cabSheet(); }};
