/* ---------- Casualidades de cine: cruces en broma entre las pelis y el resto de Arc ----------
   Se calculan al abrir la página con lo que haya, sin guardar nada. Cada una dice con cuántos datos sale y si la diferencia aguanta (más de dos errores típicos) o puede ser azar. */
const czM = l => l.reduce((a, x) => a + x, 0) / l.length, czV = l => { const m = czM(l); return l.reduce((a, x) => a + (x - m) ** 2, 0) / (l.length - 1); };
const czH = m => `${Math.floor(Math.round(m) / 60)}:${pad(Math.round(m) % 60)}`, czMin = h => `${Math.round(Math.abs(h) * 60)} min`, CZD = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'];
/** Compara dos grupos. null si no hay con qué; poco: alguno no llega a 8; z: diferencia en errores típicos. */
function czDos(a, b) {
  if (a.length < 3 || b.length < 3) return null; const A = czM(a), B = czM(b), e = Math.sqrt(czV(a) / a.length + czV(b) / b.length);
  return {A, B, d: A - B, na: a.length, nb: b.length, poco: Math.min(a.length, b.length) < 8, z: e ? Math.abs(A - B) / e : 0};
}
const czPie = (r, x, y) => `${r.na} ${x} y ${r.nb} ${y}. ${r.poco ? 'Con tan poco, esto es un chiste y no una estadística.' : r.z >= 2 ? 'La diferencia aguanta, aunque no demuestra que una cosa cause la otra.' : 'Puede ser pura casualidad.'}`;
function curios() {
  const t = today(), v = films('vista').filter(f => f.d && f.d <= t), R = v.filter(f => f.r), o = []; if (v.length < 5) return o;
  const F = new Set(v.map(f => f.d)), ini = [...F].sort()[0], E = new Set(acts().filter(a => a.k !== 'Walk').map(a => a.t.slice(0, 10))), pE = [...E].sort()[0];
  const mete = (r, n, fn, x, y) => { if (r) o.push({n, tx: fn(r), pie: czPie(r, x, y), z: r.poco ? 0 : r.z}); };
  // Noches con sueño apuntado desde la primera peli, según si la víspera hubo cine.
  const S1 = [], S0 = [], U1 = [], U0 = [], P = [], N = [], T1 = [], T0 = [];
  for (let d = add(t, -500) > ini ? add(t, -500) : ini; d < t; d = add(d, 1)) {
    const m = add(d, 1), h = slept(m), u = move(m).up, c = F.has(d); if (h) (c ? S1 : S0).push(h); if (u) (c ? U1 : U0).push(mins(u)); if (pE && d >= pE && m < t) (c ? T1 : T0).push(E.has(m) ? 100 : 0);
  }
  mete(czDos(S1, S0), 'Cine y almohada', r => `Las noches de peli duermes ${hm(r.A)}, y las demás ${hm(r.B)}. ${Math.abs(r.d) < .1 ? 'La almohada ni se entera.' : r.d < 0 ? `Cada peli te cuesta ${czMin(r.d)} de sueño.` : `El cine te regala ${czMin(r.d)} de sueño.`}`, 'noches con peli', 'sin ella');
  mete(czDos(U1, U0), 'El despertador de después', r => `Tras una peli te despiertas a las ${czH(r.A)} de media, y el resto de días a las ${czH(r.B)}. ${Math.abs(r.d) < 6 ? 'El despertador no distingue de géneros.' : r.d > 0 ? 'Los créditos finales se alargan hasta la mañana.' : 'El cine, al parecer, madruga.'}`, 'mañanas tras una peli', 'sin peli');
  mete(czDos(T1, T0), 'De la butaca al gimnasio', r => `Al día siguiente de una peli entrenas el ${num(r.A, 0)} % de las veces, y sin peli el ${num(r.B, 0)} %. ${Math.abs(r.d) < 4 ? 'Tus piernas no van al cine.' : r.d > 0 ? 'Las palomitas cuentan como carga de hidratos.' : 'El sofá tiene secuela.'}`, 'días tras una peli', 'sin ella');
  // Notas: con entreno ese día, según lo dormido, repetidas y antiguas.
  const nota = (f, a, b) => czDos(R.filter(f).map(x => x.r), R.filter(a => !f(a) && (!b || b(a))).map(x => x.r)), conE = pE ? R.filter(f => f.d >= pE) : [];
  mete(czDos(conE.filter(f => E.has(f.d)).map(f => f.r), conE.filter(f => !E.has(f.d)).map(f => f.r)), 'Crítico con agujetas', r => `Los días que entrenas pones un ${num(r.A)} de media, y los que no, un ${num(r.B)}. ${Math.abs(r.d) < .2 ? 'Sudado o no, eres el mismo crítico.' : r.d > 0 ? 'Las endorfinas también votan.' : 'Cansado no perdonas un mal guion.'}`, 'pelis en día de entreno', 'en día sin él');
  const sl = R.map(f => [slept(f.d), f.r]).filter(x => x[0]);
  mete(czDos(sl.filter(x => x[0] < 6).map(x => x[1]), sl.filter(x => x[0] >= 7).map(x => x[1])), 'Ojeras y estrellas', r => `Si has dormido menos de 6 h pones un ${num(r.A)}, y con 7 h o más un ${num(r.B)}. ${Math.abs(r.d) < .2 ? 'Tu criterio no necesita dormir.' : r.d > 0 ? 'Con sueño todo te parece una obra maestra.' : 'Con sueño, ni Spielberg aprueba.'}`, 'pelis con ojeras', 'descansado');
  mete(nota(f => f.rw), 'Jugar sobre seguro', r => `A las que repites les pones un ${num(r.A)}, y a las nuevas un ${num(r.B)}. ${r.d > .2 ? 'Gran descubrimiento: repites las que te gustan.' : 'Repites pelis que ni te entusiasman. Háztelo mirar.'}`, 'repetidas', 'nuevas');
  mete(czDos(R.filter(f => f.y && f.y < 2000).map(f => f.r), R.filter(f => f.y >= 2000).map(f => f.r)), 'Cualquier tiempo pasado', r => `Las anteriores al 2000 se llevan un ${num(r.A)}, y las de después un ${num(r.B)}. ${Math.abs(r.d) < .2 ? 'Empate entre generaciones.' : r.d > 0 ? 'Llevas dentro a un señor de 60 años.' : 'El VHS no es lo tuyo.'}`, 'de antes', 'de después');
  mete(nota(f => /^the /i.test(f.t)), 'El poder del «The»', r => `Las que empiezan por «The» sacan un ${num(r.A)}, y el resto un ${num(r.B)}. ${Math.abs(r.d) < .2 ? 'El artículo no influye. Había que comprobarlo.' : r.d > 0 ? 'Elige por el artículo y acertarás.' : 'Desconfía del artículo.'}`, 'con «The»', 'sin él');
  // Día de la semana favorito.
  const dw = CZD.map((_, i) => v.filter(f => (new Date(f.d + 'T12:00:00').getDay() + 6) % 7 === i).length), mx = Math.max(...dw), mn = Math.min(...dw), di = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0], cu = n => di(CZD.filter((_, i) => dw[i] === n)), es = v.length / 7;
  if (mx > mn) o.push({n: 'El día de la butaca', tx: `Tu día de cine: los ${cu(mx)}, con ${mx} pelis. El que menos: los ${cu(mn)}, con ${mn}.`, pie: `${v.length} pelis con fecha. ${v.length < 30 ? 'Con tan poco, esto es un chiste y no una estadística.' : (mx - es) / Math.sqrt(es) >= 2.7 ? 'Ahí hay costumbre.' : 'Por azar ya saldría un reparto parecido.'}`, z: 1});
  // Semanas completas: kilómetros corridos con mucho cine y con poco.
  if (pE) {
    const W1 = [], W0 = [], K = {}, C = {}; acts().filter(a => isRun(a.k)).forEach(a => { const m = mon(a.t.slice(0, 10)); K[m] = (K[m] || 0) + (a.d || 0); }); v.forEach(f => { const m = mon(f.d); C[m] = (C[m] || 0) + 1; });
    for (let m = add(mon(pE > ini ? pE : ini), 7); add(m, 6) < t; m = add(m, 7)) ((C[m] || 0) >= 3 ? W1 : W0).push(K[m] || 0);
    mete(czDos(W1, W0), 'Maratones de los dos tipos', r => `Las semanas de tres pelis o más corres ${num(r.A, 0)} km, y las de menos cine ${num(r.B, 0)} km. ${Math.abs(r.d) < 2 ? 'Las dos aficiones se ignoran con educación.' : r.d > 0 ? 'Más cine, más kilómetros. Tu entrenador es Rocky.' : 'O corres tú, o corren los de la pantalla.'}`, 'semanas de mucho cine', 'de poco');
  }
  return o.sort((a, b) => b.z - a.z);
}
function curioCard() {
  const l = curios(); if (!l.length) return '';
  return card('Casualidades de cine', '', `<details ${S.draft.curio ? 'open' : ''} data-d="curio"><summary>Cruces absurdos con tus datos</summary><p class="mut sm">Están para reírse. Se recalculan solos con cada peli, cada noche y cada entreno.</p><ul class="li">${l.map(c => `<li><span class="tx"><b>${esc(c.n)}</b><br>${esc(c.tx)}<small>${esc(c.pie)}</small></span></li>`).join('')}</ul></details>`);
}
