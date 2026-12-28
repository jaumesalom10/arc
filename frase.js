'use strict';
/* ---------- Frase grande de cada página y tarjetas de color por tema ----------
   Cada entrada de FRASE devuelve [conclusión, lo que toca, detalle] o null para dejar la cabecera de siempre.
   Todo sale de reglas sobre los datos: si falta el dato, no se dice. */
const minus = s => /^[A-ZÁÉÍÓÚÑ][a-záéíóúñü]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
/** Deja una tarea en lo que cabe en un titular: corta en «:», en paréntesis, en coma o en « y ». */
function corto(s, n = 42) {
  s = s.trim().replace(/[.\s]+$/, ''); if (s.length <= n) return s;
  for (const re of [/\s*[:(]/, /,\s/, /\s+y\s/]) { const i = s.search(re); if (i >= 8 && i <= n) return s.slice(0, i); }
  return s.slice(0, s.lastIndexOf(' ', n)) + '…';
}
const nomSes = s => s.race ? s.n : minus(s.n);
const media7 = () => { const l = Array.from({length: 7}, (_, i) => slept(add(today(), -i))).filter(x => x); return l.length >= 4 ? prom(l) : null; };
const primera = l => { const now = pad(NOW().getHours()) + ':' + pad(NOW().getMinutes()), p = l.filter(x => !x.ok); return p.filter(x => x.time >= now).sort((a, b) => a.time.localeCompare(b.time))[0] || p.find(x => x.top) || p[0]; };
const FRASE = {
  general() {
    const t = today(), P = sesHoy(), s = P.find(x => !x.ok), x = semaforo(), l = tasksOn(t), nx = primera(l), h = slept(t), tarde = NOW().getHours() >= 21, q = nx && corto(nx.text), D0 = [];
    if (h) D0.push(`Has dormido ${hm(h)}.`);
    const mot = x && !x.viejo ? x.r.filter(r => r !== 'sueño corto') : []; if (mot.length) D0.push(cap(juntaY(mot)) + (x.g ? '.' : ': fíate de cómo te notas.'));
    if (!h && slept(add(t, -1))) D0.push('El sueño de esta noche aún no ha llegado.');
    if (s) {
      const n = nomSes(s); if (s.race) return ['Día de carrera.', `${n}${s.km ? `, ${num(s.km)} km` : ''}.`, [...D0, x?.C.find(c => c.s === s || c.s.key === s.key)?.t].filter(Boolean).map(esc).join(' ')];
      if (s.min) D0.push(`Son ${s.min < 90 ? `${s.min} minutos` : hm(s.min / 60)}.`);
      if (!x || x.viejo && !molDe(t).length) return [`Hoy toca ${n}.`, nx ? `Y ${minus(q)}.` : s.km ? `${num(s.km)} km.` : 'Nada más.', D0.join(' ')];
      return x.g === 2 ? ['Hoy toca aflojar.', `${cap(n)}, muy suave o nada.`, D0.join(' ')] : x.g ? ['Llegas a medias.', `Hoy, ${n} sin apretar.`, D0.join(' ')] : ['Luz verde.', `Hoy, ${n}.`, D0.join(' ')];
    }
    const a = P.length ? 'Entreno hecho.' : x && !x.viejo && x.g === 2 ? 'Hoy toca descansar.' : 'Hoy no hay entreno.';
    if (nx) return [a, `${nx.time ? `A las ${nx.time}, ${minus(q)}` : `Te queda ${l.filter(y => !y.ok).length === 1 ? 'una cosa' : 'esto'}: ${minus(q)}`}.`, D0.join(' ')];
    const m = add(t, 1), sm = planWeek(mon(m)).find(y => y.date === m && !y.ok), tm = primera(tasksOn(m).filter(y => y.rep || y.date === m));
    return [l.length || P.length ? 'Todo hecho por hoy.' : 'Día libre.', sm ? `Mañana, ${nomSes(sm)}.` : tm ? `Mañana, ${minus(corto(tm.text))}.` : tarde ? 'Mañana, nada previsto.' : 'Sin nada pendiente.', D0.join(' ')];
  },
  hoy() {
    const t = today(), l = tasksOn(t), p = l.filter(x => !x.ok), nx = primera(l); if (!l.length) return ['Nada para hoy.', 'Apunta lo primero.', ''];
    return p.length ? [p.length === 1 ? 'Te queda una cosa.' : `Te quedan ${p.length} cosas.`, `${nx.time ? `A las ${nx.time}` : 'Empieza por'}${nx.time ? ', ' : ' '}${minus(corto(nx.text))}.`, ''] : ['Todo hecho.', l.length === 1 ? 'Era una cosa.' : `Eran ${l.length} cosas.`, ''];
  },
  calendario() {
    const t = today(), m = mon(t); if ((S.cal || t) !== t) return null;
    const L = []; for (let d = t; d <= add(m, 6); d = add(d, 1)) dayItems(d).filter(x => !x.ok && (d > t || !x.h || mins(x.h) >= nowMin())).forEach(x => L.push({...x, d}));
    const race = planWeek(m).find(s => s.race && s.date >= t && !s.ok), cuando = d => d === t ? 'Hoy' : d === add(t, 1) ? 'Mañana' : 'El ' + DL[dow(d)], hora = L.find(x => x.h), g = L.find(x => x.k === 'g'), nc = L.filter(x => x.k !== 'g').length;
    return [!nc ? 'Semana libre.' : nc <= 8 ? 'Semana tranquila.' : nc <= 16 ? 'Semana normal.' : 'Semana cargada.', race ? `${cuando(race.date)}, ${race.n}.` : hora ? `${cuando(hora.d)} a las ${hora.h}, ${minus(corto(hora.t))}.` : g ? `${cuando(g.d)}, ${minus(corto(g.t))}.` : 'Nada con hora fija.', nc ? `${plural(nc, 'cosa', 'cosas')} de aquí al domingo.` : ''];
  },
  entrenos() {
    const t = today(), c = carrera(), n = entrenosDe(mon(t)).length, W = planWeek(mon(t)), F = W.filter(s => !s.ok && s.date >= t), km = F.reduce((a, s) => a + (s.km || 0), 0), u = acts().find(cuenta), par = u ? -diff(u.t.slice(0, 10), t) : 0, q = c && diff(c.d, t);
    const a = c ? q === 0 ? `Hoy es ${/^marat|^media/i.test(c.n) ? 'la ' : ''}${minus(c.n)}.` : `${plural(q, 'día', 'días')} para la ${/^marat|^media/i.test(c.n) ? minus(c.n) : 'carrera'}.` : `${plural(n, 'entreno', 'entrenos')} esta semana.`;
    const b = !W.length ? c ? `Llevas ${n} de 3 esta semana.` : n >= 3 ? 'Objetivo cumplido.' : `${n === 2 ? 'Falta uno' : `Faltan ${3 - n}`} para el objetivo.` : !F.length ? 'Semana hecha.' : par >= 7 && km ? `Esta semana, volver: ${num(km)} km.` : `Esta semana quedan ${plural(F.length, 'sesión', 'sesiones')}${km ? ` y ${num(km)} km` : ''}.`;
    return [a, q === 0 ? 'Sal tranquilo.' : b, null];
  },
  inversiones() {
    const c = cart(); if (!c) return null; const v = c.res >= 0;
    return [`Tienes ${eur(c.tot, 0)}.`, set().priv ? `Un ${num(Math.abs(c.pc))} % por ${v ? 'encima' : 'debajo'} de lo que pagaste.` : `${v ? 'Ganas' : 'Pierdes'} ${eur(Math.abs(c.res), 0)} sobre lo que pagaste.`, set().priv ? `Repartido en ${plural(c.pos.length, 'posición', 'posiciones')}.` : `Un ${num(Math.abs(c.pc))} % ${v ? 'más' : 'menos'}, con ${plural(c.pos.length, 'posición', 'posiciones')}.`];
  },
  lectura() {
    const b = books('leyendo')[0]; if (!b) return ['Ningún libro abierto.', 'Elige el siguiente.', null]; if (!b.n) return null;
    const q = b.n - (b.p || 0), r = Array.from({length: 14}, (_, i) => pagesOn(add(today(), -i))).reduce((a, x) => a + x, 0) / 14, t = `«${esc(corto(b.t, 40))}»`, au = b.a ? `De ${esc(juntaY(b.a.split(', ')))}.` : '';
    return q <= 60 ? [`Te ${q === 1 ? 'queda 1 página' : `quedan ${q} páginas`}`, `para acabar ${t}.`, [au, r ? `A tu ritmo, ${plural(Math.ceil(q / r), 'día', 'días')}.` : ''].filter(Boolean).join(' ')] : [`Vas por la página ${b.p || 0} de ${b.n}.`, r ? `A tu ritmo, acabas ${t} en ${plural(Math.ceil(q / r), 'día', 'días')}.` : `Vuelve a ${t}.`, au];
  },
  objetivos() {
    const t = today(), G = goals().filter(g => !g.done), P = G.flatMap(g => g.steps.filter(s => !s.ok && s.due >= t).map(s => ({...s, g}))).sort((a, b) => a.due.localeCompare(b.due)); if (!G.length || !P.length) return null;
    const p = P[0], q = diff(p.due, t), otros = P.slice(1).filter(x => x.due === p.due).map(x => minus(corto(x.t, 60)));
    return [q === 0 ? 'Hoy vence esto:' : q <= 21 ? `Antes del ${D(p.due).getDate()} de ${ML[D(p.due).getMonth()]}:` : `Lo próximo, en ${q} días:`, `${minus(corto(p.t, 52))}.`, otros.length ? `Y también: ${esc(juntaY(otros))}.` : null];
  },
  peliculas() {
    const Y = today().slice(0, 4), n = yearCount('pelis', Y), f = films('vista')[0]; if (!n || !f) return null;
    return [`${plural(n, 'película', 'películas')} este año.`, `La última, «${esc(corto(f.t, 40))}».`, null];
  },
  cuerpo() {
    if (cday() !== today()) return null; const m = media7(); if (!m) return null; const f = Math.round((7 - m) * 60);
    return [`Duermes ${hm(m)} de media.`, f > 4 ? `Te faltan ${minTxt(f)} por noche para llegar a 7.` : 'Vas bien de sueño.', null];
  }
};
/** Titular de la página: [conclusión, lo que toca, detalle], ya escapado, o null. */
function frase(p) {
  if (!FRASE[p]) return null; try { const f = FRASE[p](); return f && f.map((x, i) => x && (['lectura', 'peliculas'].includes(p) || i === 2 ? x : esc(x)).replace(/(\d) (€|h|%|km|min)/g, '$1\u00a0$2').replace(/(\u00a0h) (\d)/g, '$1\u00a0$2')); } catch (e) { console.warn('frase', p, e); return null; }
}
const fraseH = (f, k) => `${k ? `<span class="fk">${k}</span>` : ''}<h1>${f[0]} <em>${f[1]}</em></h1>`;
function fraseTile() {
  const t = today(), f = frase('general') || ['Hoy.', ''], s = sesHoy().find(x => !x.ok), nx = primera(tasksOn(t));
  return `<header class="fra z">${fraseH(f, `${cap(DL[dow(t)])}, ${D(t).getDate()} de ${ML[D(t).getMonth()]}`)}${f[2] ? `<p class="mut">${f[2]}</p>` : ''}<div class="row">${s ? `<button class="btn p" data-a="sess" data-v="${s.key}">Ver la sesión</button>` : ''}<button class="btn ${s ? '' : 'p'}" data-a="focus" data-v="${nx?.id || ''}">Modo foco</button></div></header>`;
}
/* Cuenta del día, sobre la línea de horas de la tarjeta Hoy. */
function cuentaHoy() {
  const t = today(), l = tasksOn(t), hs = habits(), P = sesHoy(), n = l.length + hs.length + P.length, k = l.filter(x => x.ok).length + hs.filter(h => marked(h, t)).length + P.filter(x => x.ok).length, foc = day(t).focus || 0;
  return `${dayLine(t)}${n ? `<p class="cn"><b>${k} de ${n}</b> hechas${foc ? `, ${foc} min de foco` : ''}</p>` : ''}`;
}

/* ---- Tarjetas: número grande, una línea y una gráfica pequeña con el color del tema ---- */
const barrasC = (l, cls) => { const mx = Math.max(...l, .01); return `<div class="cb" aria-hidden="true">${l.map((v, i) => `<i class="${v ? cls(i) : 'cz'}" style="height:${v / mx * 100}%"></i>`).join('')}</div>`; };
const ejeC = (...l) => `<div class="cx" aria-hidden="true">${l.map(x => `<span>${x}</span>`).join('')}</div>`;
const colorTile = (p, tit, n, u, txt, g) => `<section class="t q ct" data-t="${p}"><button data-a="tab" data-v="${p}">${tit}</button><div class="k">${n}${u ? `<small> ${u}</small>` : ''}</div><p>${txt}</p>${g ? `<div class="e">${g}</div>` : ''}</section>`;
function suenoTile() {
  const t = today(), l = Array.from({length: 14}, (_, i) => slept(add(t, i - 13))), h = l[13] ?? l[12], m = media7(); if (h == null || l.filter(x => x).length < 4) return '';
  const [a, b] = hm(h).split(' h '); return colorTile('cuerpo', l[13] == null ? 'Sueño de ayer' : 'Sueño', `${a}<small> h </small>${b}`, '', m ? `${hm(m)} de media en 7 noches` : '', barrasC(l.map(x => x || 0), i => i === (l[13] == null ? 12 : 13) ? 'ch' : i < 7 ? 'cp' : '') + ejeC('14 noches', 'hoy'));
}
function semanaTile() {
  const t = today(), m = mon(t), P = planWeek(m), ds = [0, 1, 2, 3, 4, 5, 6].map(i => add(m, i)), dur = d => actsOn(d).filter(cuenta).reduce((a, x) => a + x.s / 60, 0), plan = d => P.filter(s => s.date === d && !s.ok).reduce((a, s) => a + (s.min || (s.km || 0) * 6.5 || 40), 0), n = entrenosDe(m).length;
  if (!acts().length && !P.length) return ''; const F = P.filter(s => !s.ok), km = F.reduce((a, s) => a + (s.km || 0), 0), gy = F.filter(s => s.k === 'gym').length, tx = [km && `${num(km)} km`, gy && `${gy} de fuerza`].filter(Boolean);
  const hechas = P.length ? P.filter(s => s.ok).length : n;
  return colorTile('entrenos', 'Entreno', hechas, `de ${P.length || 3}`, P.length ? F.length ? `Quedan ${juntaY(tx) || plural(F.length, 'sesión', 'sesiones')}` : 'Semana hecha' : 'esta semana', barrasC(ds.map(d => dur(d) || (d >= t ? plan(d) : 0)), i => dur(ds[i]) ? '' : ds[i] === t ? 'ch' : 'cp') + `<div class="cx d" aria-hidden="true">${DS.map(x => `<span>${x[0]}</span>`).join('')}</div>`);
}
/** Una página en pequeño, con su color si lo tiene. null: que la pinte miniTile como siempre. */
function temaTile(p) {
  if (p === 'inversiones') { const c = cart(); if (!c) return null; const V = Object.entries(S.meta.valor?.d || {}).sort().slice(-90), [n] = eur(c.tot, 0).split(' €'); return colorTile(p, 'Inversiones', n, '€', set().priv ? `${pct(c.pc)} sobre lo que pagaste` : `${eur(Math.abs(c.res), 0)} ${c.res >= 0 ? 'más' : 'menos'} de lo que pagaste`, V.length > 2 && !set().priv ? mini(V.map(x => x[1])) + ejeC(fd(V[0][0]), 'hoy') : ''); }
  if (p === 'lectura') { const b = books('leyendo')[0]; if (!b?.n) return null; const q = b.n - (b.p || 0), f = q <= 99; return colorTile(p, 'Lectura', f ? q : b.p || 0, f ? 'pág.' : `de ${b.n}`, `${f ? 'para acabar ' : ''}«${esc(corto(b.t, 34))}»`, `<div class="bar"><i style="width:${Math.min(100, (b.p || 0) / b.n * 100)}%"></i></div>${ejeC(b.p || 0, b.n)}`); }
  if (p === 'peliculas') { const Y = today().slice(0, 4), n = yearCount('pelis', Y), f = films('vista')[0]; if (!f) return null; const g = goals().find(x => (x.auto || []).some(a => a[0] === 'pelis') && (x.due || '').startsWith(Y)), M = g?.auto.find(a => a[0] === 'pelis')[1]; return colorTile(p, 'Películas', n, M ? `de ${M}` : '', `${M ? 'La' : 'este año. La'} última, «${esc(corto(f.t, 30))}»`, M ? `<div class="bar"><i style="width:${Math.min(100, n / M * 100)}%"></i></div>` : ''); }
  return null;
}
/* Entrenos: lo corrido y lo que pide el plan, semana a semana, hasta la carrera. */
function kmTile() {
  const t = today(), m = mon(t), P = S.meta.plan?.date >= t ? S.meta.plan : null, fin = P ? mon(P.date) : m, W = []; for (let x = add(m, P ? -56 : -77); x <= fin && W.length < 40; x = add(x, 7)) W.push(x);
  const pl = x => x < m ? 0 : planWeek(x).filter(s => !s.ok && s.date >= t).reduce((a, s) => a + (s.km || 0), 0), V = W.map(x => ({x, r: kmWeek(x), p: pl(x)})), mx = Math.max(...V.map(v => v.r + v.p)); if (mx < 1) return '';
  const h = V.find(v => v.x === m), top = V.filter(v => v.x > m && v.x < fin).sort((a, b) => b.p - a.p)[0], i0 = W.indexOf(m);
  return `<section class="card ct km0" data-t="entrenos"><header><h2>Km por semana</h2><span>${P ? `hasta el ${fd(P.date)}` : '12 semanas'}</span></header><div><div class="k">${num(h.r)}<small> ${h.p ? `de ${num(h.r + h.p)} ` : ''}km</small></div><p class="mut sm">${P && top?.p ? `Esta semana. El tope antes de la carrera son ${num(top.p, 0)} km, la semana del ${fd(top.x)}.` : 'Esta semana.'}</p></div>
  <div role="img" aria-label="Kilómetros por semana, corridos y previstos"><div class="cb g">${V.map(v => `<i class="${v.r + v.p ? '' : 'cz'} ${v.x === m ? 'ch' : ''}" title="Semana del ${fd(v.x)}: ${num(v.r)} km${v.p ? ` y ${num(v.p)} previstos` : ''}" style="height:${(v.r + v.p) / mx * 100}%">${v.p ? `<u style="height:${v.p / (v.r + v.p) * 100}%"></u>` : ''}</i>`).join('')}</div><div class="cx p"><span>${ML[D(W[0]).getMonth()].slice(0, 3)}</span>${P && i0 > 2 && W.length - i0 > 4 ? `<span style="position:absolute;left:${(i0 + .5) / W.length * 100}%;transform:translateX(-50%)">hoy</span>` : ''}<span>${P ? 'carrera' : 'hoy'}</span></div></div></section>`;
}
