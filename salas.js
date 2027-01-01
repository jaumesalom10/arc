/* ---------- Oscars, filmografías, idas al cine y Star Wars en mayo (página Películas) ----------
   meta/oscars = {ed, nom, gala, at, pre: [{t, o, y, n: apartados, d: estreno en cines}], f: [{t, o, y, n: nominaciones, p: [plataformas], d}]}: con f vacío sale la preselección; con nominadas salen las dos listas y se quedan guardadas.
   meta/filmo.f = [{n, l: [{t, o, y, v: ya vista, bn}]}]. meta/salas = {v: {'AAAA-MM-DD': true}, e: euros al mes de la suscripción} guarda las idas al cine. */
const vistaDe = f => { const k = [lbNorm(f.t), lbNorm(f.o || f.t)]; return !!f.v || films('vista').some(x => k.includes(lbNorm(x.t)) && (!x.y || Math.abs(x.y - f.y) < 2)); };
const plegado = (id, n, h) => `<details ${S.draft[id] ? 'open' : ''} data-d="${id}"><summary>${n}</summary>${h}</details>`;
function oscCard() {
  const O = S.meta.oscars, t = today(); if (!O?.gala) return '';
  const nom = O.f?.length, con = l => (l || []).map(f => ({...f, vis: vistaDe(f)})).sort((a, b) => a.vis - b.vis || b.n - a.n), PR = con(O.pre), L = nom ? con(O.f) : PR, v = L.filter(f => f.vis).length, q = L.length - v, dias = diff(O.gala, t), falta = diff(O.nom, t);
  const esN = f => nom && O.f.some(x => lbNorm(x.o || x.t) === lbNorm(f.o || f.t)), de = (f, N) => [`${f.n} ${N ? f.n === 1 ? 'nominación' : 'nominaciones' : f.n === 1 ? 'apartado' : 'apartados'}`, !N && esN(f) ? 'nominada' : '', !f.vis && f.p?.length ? f.p.join(', ') : '', !f.vis && f.d ? `${f.d > t ? 'llega al cine el' : 'en cines desde el'} ${fd(f.d)}` : ''].filter(Boolean).join(' · ');
  const fila = N => f => `<li><span class="tx">${esc(f.t)}<small>${esc(de(f, N))}</small></span>${f.vis ? '<b class="up sm">Vista</b>' : ''}</li>`, lista = (id, n, l, N) => l.length ? plegado(id, n, `<ul class="li">${l.map(fila(N)).join('')}</ul>`) : '';
  const aviso = nom ? dias > 0 ? q ? `Te quedan ${q} por ver y ${dias} ${dias === 1 ? 'día' : 'días'} hasta la gala: ${num(Math.max(1, Math.ceil(q / Math.max(1, dias / 7))), 0)} por semana para verlas todas.` : 'Las has visto todas. Ya puedes opinar con razón.' : dias === 0 ? 'La gala es hoy.' : `La gala fue el ${fd(O.gala)}.`
    : falta > 0 ? `Las nominaciones salen el ${fd(O.nom)} y la gala es el ${fd(O.gala)}. Mientras tanto, estas son las que salen en más apartados de la preselección de la Academia.` : 'Las nominaciones ya deberían haber salido, pero aún no están aquí. Esto es la preselección.';
  return card('Oscars', L.length ? `${v} de ${L.length} vistas` : '', `<p class="sm">${aviso}</p>${L.length ? `<div class="bar e"><i style="width:${v / L.length * 100}%"></i></div>${nom ? lista('oscars', `Nominadas (${L.length})`, L, 1) : ''}${lista('oscpre', `Preselección (${PR.length})`, PR, 0)}<p class="mut sm">${nom ? 'Listas consultadas' : 'Lista consultada'} el ${fd(O.at)}.</p>` : ''}`);
}
/** Directores cuya obra quiere completar. La siguiente es una sin ver que esté en el catálogo, con plataforma comprobada. */
function filmoCard() {
  const F = S.meta.filmo?.f; if (!F?.length) return ''; const C = veoCat();
  return card('Filmografías por completar', 'sin prisa', F.map((g, i) => {
    const l = g.l.map(f => ({...f, vis: vistaDe(f)})), v = l.filter(f => f.vis).length, s = l.map(f => f.vis ? null : C.find(c => !c.vis && lbNorm(c.o || c.t) === lbNorm(f.o || f.t) && Math.abs(c.y - f.y) < 2)).find(Boolean);
    return `<div class="st" style="gap:4px"><div class="row sp nw"><b>${esc(g.n)}</b><span class="sm">${v} de ${l.length}</span></div><div class="bar e"><i style="width:${v / l.length * 100}%"></i></div>${s ? `<p class="sm">Puedes seguir con «${esc(s.t)}», en ${s.p.map(esc).join(', ')}.</p>` : ''}${plegado('filmo' + i, 'Ver la lista', `<ul class="li">${l.map(f => `<li><span class="tx">${esc(f.t)}<small>${[f.y, f.bn ? 'en blanco y negro' : ''].filter(Boolean).join(' · ')}</small></span>${f.vis ? '<b class="up sm">Vista</b>' : ''}</li>`).join('')}</ul>`)}</div>`;
  }).join(''));
}
const salas = () => Object.entries(S.meta.salas?.v || {}).filter(([, v]) => v).map(([d]) => d).sort().reverse();
function salaCard() {
  const t = today(), l = salas(), m = l.filter(d => d.startsWith(t.slice(0, 7))).length, y = l.filter(d => d.startsWith(t.slice(0, 4))).length, hoy = l.includes(t), V = films('vista'), e = +S.meta.salas?.e || 0, eur = n => num(n, 2) + ' €', meses = +t.slice(5, 7);
  return card('Idas al cine', `${y} en ${t.slice(0, 4)}`, `<div class="k0">${m} <small>${m === 1 ? 'vez' : 'veces'} en ${ML[+t.slice(5, 7) - 1]}</small></div>${e ? `<p class="sm">${m ? `Este mes, cada visita te sale a <b>${eur(e / m)}</b>.` : `Pagas ${eur(e)} al mes y este mes aún no has ido.`}${meses > 1 && y ? ` En lo que va de año, a <b>${eur(e * meses / y)}</b>.` : ''}</p>` : ''}<div class="row"><button class="btn ${hoy ? '' : 'p'}" data-a="sala" data-v="${t}" aria-pressed="${hoy}">${hoy ? 'Quitar la de hoy' : 'Hoy he ido al cine'}</button><label class="btn dt">Otro día<input type="date" data-c="sala" min="2027-01-01" max="${t}" aria-label="Día que fuiste al cine"></label></div>
  ${l.length ? `<ul class="li">${l.slice(0, 5).map(d => `<li><span class="tx">${fd(d)}<small>${V.filter(f => f.d === d).map(f => esc(f.t)).join(', ')}</small></span><button class="x" data-a="sala" data-v="${d}" aria-label="Quitar la del ${fd(d)}">×</button></li>`).join('')}</ul>` : '<p class="mut sm">Un toque cada vez que vayas, también si vas solo.</p>'}`);
}
/* Del 4 al 31 de mayo: la saga en el orden de los episodios. Cuenta las vistas desde el día 4 de este año. */
const SWS = [['I: La amenaza fantasma', 'Star Wars: Episode I – The Phantom Menace'], ['II: El ataque de los clones', 'Star Wars: Episode II – Attack of the Clones'], ['III: La venganza de los Sith', 'Star Wars: Episode III – Revenge of the Sith'], ['IV: Una nueva esperanza', 'Star Wars'], ['V: El Imperio contraataca', 'The Empire Strikes Back'], ['VI: El retorno del Jedi', 'Return of the Jedi'], ['VII: El despertar de la Fuerza', 'Star Wars: The Force Awakens'], ['VIII: Los últimos Jedi', 'Star Wars: The Last Jedi'], ['IX: El ascenso de Skywalker', 'Star Wars: The Rise of Skywalker']];
function mayo4(general) {
  const t = today(), a = t.slice(0, 4) + '-05-04'; if (general ? t !== a : t < a || t > t.slice(0, 4) + '-05-31') return '';
  const V = films('vista').filter(f => f.d >= a).map(f => lbNorm(f.t)), v = SWS.map(x => V.includes(lbNorm(x[1]))), n = v.filter(Boolean).length, s = SWS[v.indexOf(false)], p = `<p>${t === a ? 'Hoy es 4 de mayo. ' : ''}${s ? `${n ? 'Te toca' : 'Empieza la saga con'} el episodio ${s[0]}.` : 'Saga completa. Que la Fuerza te acompañe.'}</p>${n ? `<p class="mut sm">${n} de 9 este mayo.</p>` : ''}`;
  return general ? `<section class="t f prt"><div class="tt">Día de Star Wars</div>${p}</section>` : card('Star Wars', '', p);
}
const salaPon = d => { const v = S.meta.salas?.v?.[d]; save('meta/salas', {v: {[d]: v ? null : true}}); refresh(true); toast(v ? 'Quitada.' : 'Apuntada.'); };
Object.assign(VEOACT, {sala: salaPon});
const salaFecha = e => { const d = e.value; if (d && d <= today() && !S.meta.salas?.v?.[d]) salaPon(d); };
