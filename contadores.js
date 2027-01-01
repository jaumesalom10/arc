'use strict';
/* ---------- Contadores: cómo van la semana y el año (pestaña dentro de Objetivos). Cada uno sale de su objetivo:
   despertar (desp, en noche.js), entrenos («45 de 52 semanas con 3 o más entrenos») y lectura corta con mínimo semanal (art: true).
   days.<d>.inv = artículos leídos ese día, de medio en medio. Consultas al mes (mes: cuántas, quien: [nombres]): days.<d>.ask = [nombre, …].
   Pelis: la meta del año es la de auto en su objetivo y la semana, sem.pelis; salen de films(), Letterboxd y lo apuntado aquí ---------- */
const invDe = d => +day(d).inv || 0;
const artMeta = () => goals().find(g => g.art && !g.done);
const invSem = m => [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => a + invDe(add(m, i)), 0);
const invTxt = n => (n % 1 ? (n > 1 ? Math.floor(n) : '') + '½' : String(n));
const ART = n => `${invTxt(n)} ${n > 1 ? 'artículos' : 'artículo'}`;
const askMeta = () => goals().find(g => g.mes && !g.done);
const askMes = k => Object.keys(S.days).filter(d => d.startsWith(k)).sort().flatMap(d => (day(d).ask || []).map((n, i) => ({d, n, i})));
const askN = (g, Y) => ML.filter((_, i) => askMes(`${Y}-${pad(i + 1)}`).length >= g.mes).length;
const cineMeta = Y => { const g = goals().find(x => !x.done && (x.due || '').startsWith(Y) && (x.auto || []).some(a => a[0] === 'pelis')); return g ? {meta: g.auto.find(a => a[0] === 'pelis')[1], k: g.sem?.pelis || 2} : null; };
const cineSem = m => films('vista').filter(f => f.d >= m && f.d <= add(m, 6));
const estre = r => r ? `${r >= 2 ? Math.floor(r / 2) : ''}${Math.round(r) % 2 ? '½' : ''} ★` : '';
const entMeta = () => { for (const g of goals()) { const q = !g.done && (g.ind || '').match(/(\d+) de (\d+) semanas con (\d+) o más entrenos/i); if (q) return {id: g.id, meta: +q[1], tot: +q[2], n: +q[3]}; } return null; };
// Las semanas del año son las que acaban dentro de él, igual que en el indicador de entrenos.
function semAno(Y, f, k) {
  const t = today(), L = []; for (let m = mon(Y + '-01-01'); m <= Y + '-12-31'; m = add(m, 7)) if (add(m, 6).startsWith(String(Y))) L.push({m, v: m > t ? null : f(m)});
  return {L, ok: L.filter(x => x.v != null && x.v >= k).length, tot: L.length, van: L.filter(x => x.v != null && (add(x.m, 6) < t || x.v >= k)).length};
}
const semCeldas = (A, k, txt, l) => `<div class="cty" role="img" aria-label="${esc(l)}">${A.L.map(({m, v}) => `<i class="${v == null ? 'fu' : v >= k ? 'si' : v > 0 ? 'me' : ''} ${m === mon(today()) ? 't' : ''}" ${v == null ? '' : `data-a="info" title="${esc(`Semana del ${fd(m)}: ${txt(v)}`)}"`}></i>`).join('')}</div>`;
const contDias = (m, f) => `<div class="dsw">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = add(m, i), fu = d > today(), x = f(d, fu); return `<${x.a && !fu ? `button data-a="${x.a}" data-v="${d}"` : 'span'} class="${x.c || ''} ${d === today() ? 't' : ''} ${fu ? 'fu' : ''}" aria-label="${esc(`${cap(DL[i])} ${fd(d)}: ${x.l}`)}"><span>${DS[i][0]}</span><i></i><small>${x.s || '–'}</small></${x.a && !fu ? 'button' : 'span'}>`; }).join('')}</div>`;
function viewCont() {
  const t = today(), Y = yearNow(), m = S.week || mon(t), hoy = m === mon(t), ds = [0, 1, 2, 3, 4, 5, 6].map(i => add(m, i)), F = [], C = [], D0 = despMeta(), E = entMeta(), R = artMeta(), Q = askMeta(), P = cineMeta(Y);
  if (D0) {
    const s = ds.filter(d => d <= t && despDe(D0, d).r === 'si').length;
    F.push(['cuerpo', 'Despertar', s, 'días', despN(D0, Y), 'días']);
    C.push(['cuerpo', card('Despertar', `${D0.desp.map(x => x.replace(/^0/, '')).join(' a ')}`, despBox(D0, m, Y))]);
  }
  if (E) {
    const dia = d => actsOn(d).filter(cuenta), n = entrenosDe(m).length, A = semAno(Y, x => entrenosDe(x).length, E.n);
    F.push(['entrenos', 'Entrenos', `${n} de ${E.n}`, '', A.ok, `de ${E.meta} semanas`]);
    C.push(['entrenos', card('Entrenos', `mínimo ${E.n} por semana`, `<div class="k0">${n} de ${E.n} <small>${n >= E.n ? 'conseguido' : hoy ? `te ${E.n - n === 1 ? 'falta 1' : `faltan ${E.n - n}`} esta semana` : 'esa semana'}</small></div>
    ${contDias(m, (d, fu) => { const l = fu ? [] : dia(d); return {c: l.length ? 'si' : '', s: l.length > 1 ? '×' + l.length : l.length ? '✓' : '', l: l.map(a => a.n).join(', ') || 'sin entreno'}; })}
    <p class="mut sm">Se cuentan solos, de Garmin y Strava. La maratón contará como uno más.</p>
    <p class="sm"><b>${A.ok}</b> ${A.ok === 1 ? 'semana conseguida' : 'semanas conseguidas'} en ${Y}. Tu objetivo son ${E.meta} de ${E.tot}.</p>${semCeldas(A, E.n, v => plural(v, 'entreno', 'entrenos'), `${A.ok} semanas con ${E.n} entrenos o más en ${Y}`)}`)]);
  }
  if (R) {
    const k = primero(R.min, 1), n = invSem(m), A = semAno(Y, invSem, k), tot = Object.keys(S.days).filter(d => d.startsWith(String(Y))).reduce((a, d) => a + invDe(d), 0);
    F.push(['inversiones', 'Leer de inversión', `${invTxt(n)} de ${k}`, '', invTxt(tot), tot > 1 ? 'artículos' : 'artículo']);
    C.push(['inversiones', card('Leer de inversión', `mínimo ${k} por semana`, `<div class="k0">${invTxt(n)} de ${k} <small>${n >= k ? 'conseguido' : hoy ? 'esta semana' : 'esa semana'}</small></div>
    ${contDias(m, (d, fu) => { const v = fu ? 0 : invDe(d); return {a: 'invd', c: v >= 1 ? 'si' : v ? 'me' : '', s: v ? invTxt(v) : '', l: v ? ART(v) : 'nada apuntado'}; })}
    ${hoy ? '<div class="row"><button class="btn p" data-a="inv" data-v="0.5">Medio artículo hoy</button><button class="btn" data-a="inv" data-v="1">Uno entero</button></div>' : ''}<p class="mut sm">Toca un día para cambiarlo: medio, uno, dos o nada.</p>
    <p class="sm"><b>${ART(tot)}</b> en ${Y}, y ${A.ok} ${A.ok === 1 ? 'semana' : 'semanas'} con el mínimo.</p>${semCeldas(A, k, v => v ? ART(v) : 'nada', `${A.ok} semanas con el mínimo en ${Y}`)}<div class="row"><button class="btn" data-a="goal" data-v="${R.id}">Cambiar el mínimo</button></div>`)]);
  }
  if (Q) {
    // Mirando una semana pasada, se apunta en su último día.
    const d = add(m, 6) < t ? add(m, 6) : t, k = d.slice(0, 7), l = askMes(k), ml = ML[+k.slice(5) - 1], A = askN(Q, Y);
    F.push(['consulta', Q.amb, `${l.length} de ${Q.mes}`, hoy ? 'este mes' : `en ${ml}`, A, 'de 12 meses']);
    C.push(['consulta', card(esc(Q.amb), `mínimo ${Q.mes} al mes`, `<div class="k0">${l.length} de ${Q.mes} <small>${l.length >= Q.mes ? 'conseguido' : ''} en ${ml}</small></div>
    <p class="sm">¿A quién has preguntado${hoy ? ' hoy' : ''}?</p><div class="chips">${(Q.quien || ['Consulta']).map(n => `<button class="chip" data-a="ask" data-v="${d}|${esc(n)}">${esc(n)}</button>`).join('')}</div>
    ${l.length ? `<ul class="li">${l.map(x => `<li><span class="tx">${esc(x.n)}<small>${fd(x.d)}</small></span><button class="x" data-a="askx" data-v="${x.d}|${x.i}" aria-label="Quitar ${esc(x.n)}, ${fd(x.d)}">×</button></li>`).join('')}</ul>` : ''}
    <p class="sm"><b>${A}</b> ${A === 1 ? 'mes conseguido' : 'meses conseguidos'} en ${Y}.</p><div class="ctm" role="img" aria-label="${A} de 12 meses en ${Y}">${ML.map((n, i) => { const q = `${Y}-${pad(i + 1)}`, c = q > t.slice(0, 7) ? 'fu' : askMes(q).length >= Q.mes ? 'si' : ''; return `<span><i class="${c} ${q === t.slice(0, 7) ? 't' : ''}"></i>${n[0].toUpperCase()}</span>`; }).join('')}</div>`)]);
  }
  if (P) {
    const l = cineSem(m), n = l.length, A = semAno(Y, x => cineSem(x).length, P.k), tot = yearCount('pelis', Y), par = f => f.lb ? null : l.find(x => x.lb && x.d === f.d);
    F.push(['peliculas', 'Pelis', `${n} de ${P.k}`, '', tot, `de ${P.meta}`]);
    C.push(['peliculas', card('Pelis', `mínimo ${P.k} por semana`, `<div class="k0">${n} de ${P.k} <small>${n >= P.k ? 'conseguido' : hoy ? 'esta semana' : 'esa semana'}</small></div>
    ${contDias(m, (d, fu) => { const v = fu ? [] : l.filter(f => f.d === d); return {c: v.length ? 'si' : '', s: v.length > 1 ? '×' + v.length : v.length ? '✓' : '', l: v.map(f => f.t).join(', ') || 'ninguna'}; })}
    ${hoy ? veoBtn() + mesBox() : ''}
    ${l.length ? `<ul class="li">${l.map(f => { const q = par(f), x = `${esc(f.t)}<small>${[fd(f.d), f.lb ? 'de Letterboxd' : '', fraseDe(f)].filter(Boolean).join(' · ')}</small>`; return `<li>${f.lb ? `<span class="tx">${x}</span>` : `<button class="tx" data-a="film" data-v="${f.id}">${x}</button>`}<b>${estre(f.r)}</b></li>${q ? `<li class="sm"><span class="tx">¿Es la misma que «${esc(q.t)}», de Letterboxd?</span><button class="btn" data-a="cinex" data-v="${f.id}">Sí, quitar</button></li>` : ''}`; }).join('')}</ul>` : ''}
    <p class="mut sm">Lo que apuntes en Letterboxd entra solo, con tu nota, en unas horas. Apunta aquí solo las que no pongas allí.</p>
    ${hoy ? `<div class="cin"><label>Peli que has visto hoy<input id="cine-t" data-k data-enter="cine" data-v="" value="${esc(S.draft['cine-t'] || '')}"></label><label>Nota<select id="cine-r"><option value="">Sin nota</option>${[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(r => `<option value="${r}">${estre(r)}</option>`).join('')}</select></label><button class="btn p" data-a="cine">Apuntar</button></div>` : ''}
    <p class="sm"><b>${tot}</b> de ${P.meta} en ${Y}</p>${barraR(tot, P.meta, Y)}<p class="sm">${[ritmo(tot, P.meta, Y, ['peli', 'pelis']), proyec(tot, Y, ['peli', 'pelis'])].filter(Boolean).join(' ')}</p>${semCeldas(A, P.k, v => plural(v, 'peli', 'pelis'), `${A.ok} semanas con ${P.k} pelis o más en ${Y}`)}`)]);
  }
  if (!F.length) return '<p class="mut">Todavía no hay contadores.</p>';
  return `<div class="row sp nw"><h2>${hoy ? 'Esta semana' : `Semana del ${fd(m)}`}</h2><div class="row nw"><button class="btn" data-a="week" data-v="-7" aria-label="Semana anterior">←</button>${hoy ? '' : '<button class="btn" data-a="week" data-v="7" aria-label="Semana siguiente">→</button>'}</div></div>
  <section class="card ctt"><div class="cth"><span></span><span>${hoy ? 'Semana' : fd(m)}</span><span>${Y}</span></div>${F.map(([c, n, a, au, y, yu]) => `<div data-t="${c}"><b>${esc(n)}</b><span><strong>${a}</strong> ${au}</span><span><strong>${y}</strong> ${yu}</span></div>`).join('')}</section>
  <div class="two">${[...C.slice(D0 ? 1 : 0), ...C.slice(0, D0 ? 1 : 0)].map(([c, h]) => `<div class="ctc" data-t="${c}">${h}</div>`).join('')}</div>`;
}
const contTabs = () => entMeta() || despMeta() || artMeta() || askMeta() || cineMeta(yearNow()) ? `<div class="chips et" role="group" aria-label="Partes de Objetivos">${[['', 'Objetivos'], ['cont', 'Contadores']].map(([k, n]) => `<button class="chip" data-a="ob" data-v="${k}" aria-pressed="${(S.ob || '') === k}">${n}</button>`).join('')}</div>` : '';
const contIr = g => g.desp || g.art || g.mes ? '<div class="row"><button class="btn" data-a="ob" data-v="cont">Ver contador</button></div>' : '';
const contMini = (g, Y) => g.desp ? `<p class="sm"><b>${plural(despN(g, Y), 'día', 'días')}</b> en ${Y}. Se marca solo con la hora del Garmin.</p>${contIr(g)}` : g.art || g.mes ? contIr(g) : '';
const invPon = (d, v) => { save('days/' + d, {inv: v || null}); refresh(true); toast(`${d === today() ? 'Hoy' : cap(DL[dow(d)]) + ' ' + fd(d)}: ${v ? ART(v) : 'nada'}`); };
const CONTACT = {
  ob: v => { S.ob = v; refresh(true); scrollTo(0, 0); },
  ask: v => { const [d, n] = v.split('|'); save('days/' + d, {ask: [...(day(d).ask || []), n]}); refresh(true); toast(`Apuntado: ${n}, ${d === today() ? 'hoy' : fd(d)}`); },
  askx: v => { const [d, i] = v.split('|'), l = [...(day(d).ask || [])]; l.splice(+i, 1); save('days/' + d, {ask: l}); refresh(true); },
  cine: () => { const t = val('cine-t').trim(), r = +val('cine-r') || null; if (!t) return toast('Pon el título.'); save('films/' + uid(), {t: cap(t), st: 'vista', d: today(), r, at: NOW().getTime()}); delete S.draft['cine-t']; document.activeElement?.blur(); refresh(true); toast(`Apuntada: ${cap(t)}${r ? ', ' + estre(r) : ''}`); },
  cinex: id => { drop('films/' + id); refresh(true); toast('Quitada. Se queda la de Letterboxd.'); },
  inv: v => invPon(today(), invDe(today()) + +v),
  invd: d => { const v = invDe(d), l = [0, .5, 1, 2]; invPon(d, l[(l.indexOf(v) + 1) % 4]); }
};
