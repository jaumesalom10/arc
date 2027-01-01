/* ---------- «¿Qué veo hoy?»: cómo estás, cuánto tiempo y dos pelis, una ya vista y otra nueva ----------
   El catálogo está en meta/cine.f: {t, o: título original, y, min, w: [1 ligera, 2 intermedia, 3 pesada], p: [plataformas], c: día en que se comprobó, v: ya vista, r: nota 0-10, bn: blanco y negro, q: de qué va}.
   Lo que entra por films() pasa solo a «ya vista». meta/cinevis.v guarda las que marcas a mano como vistas. */
const VEOW = [[1, 'Ligera', 'No quiero pensar en nada'], [2, 'Intermedia', 'Algo con miga, sin esforzarme'], [3, 'Pesada', 'Estoy fino, aunque sea lenta o dura']];
// Tope de cada tramo en minutos, con cinco de margen.
const VEOT = [[96, 'Hora y media'], [125, '2 h'], [155, '2 h y media'], [181, '3 h'], [9999, 'Más de 3 h']];
const veoK = f => lbNorm(f.o || f.t) + (f.y || ''), veoDur = m => `${Math.floor(m / 60)} h${m % 60 ? ' ' + m % 60 + ' min' : ''}`;
const veoHash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991; return h; };
function veoCat() {
  const M = S.meta.cinevis?.v || {}, V = {}; films('vista').forEach(f => { const k = lbNorm(f.t); (V[k] = V[k] || []).push(f); });
  return (S.meta.cine?.f || []).map(f => { const l = [...new Set([lbNorm(f.t), lbNorm(f.o || f.t)])].flatMap(k => V[k] || []).filter(x => !x.y || Math.abs(x.y - f.y) < 2).sort((a, b) => (b.d || '').localeCompare(a.d || '')), k = veoK(f); return {...f, k, man: !f.v && !l.length && !!M[k], vis: !!(f.v || l.length || M[k]), r: l.find(x => x.r)?.r || f.r, d: l[0]?.d}; });
}
/** Primero las que llenan el hueco, en un orden que cambia cada día; las de blanco y negro, detrás; luego las más cortas. */
function veoLista(w, i, vis) {
  const t = today(), hi = VEOT[i][0], lo = i ? VEOT[i - 1][0] : 0, l = veoCat().filter(f => f.w.includes(w) && f.min <= hi && f.vis === vis && !(vis && f.d && diff(t, f.d) < 60)).map(f => ({...f, corta: f.min <= lo}));
  return l.sort((a, b) => a.corta - b.corta || (a.corta ? b.min - a.min : !!a.bn - !!b.bn || veoHash(t + a.k) - veoHash(t + b.k)));
}
const veoFila = (f, n) => `<section class="veo"><p class="mut sm">${n}</p>${f ? `<h3>${esc(f.t)}</h3><p class="sm"><b>${veoDur(f.min)}</b> · ${f.p.map(esc).join(', ')}</p><p>${esc(f.q || '')}</p><p class="mut sm">${[f.y, f.y < 1990 ? 'clásico' : '', f.bn ? 'en blanco y negro' : '', f.vis && f.r ? `le diste ${estre(f.r)}` : '', f.corta ? 'más corta que tu hueco' : ''].filter(Boolean).join(' · ')}</p><p class="mut sm">Plataforma comprobada el ${fd(f.c)}</p>${f.vis ? f.man ? `<button class="btn" data-a="veono" data-v="${f.k}">No la he visto</button>` : '' : `<button class="btn" data-a="veosi" data-v="${f.k}">Ya la he visto</button>`}` : '<p>No tengo ninguna así en la selección.</p>'}</section>`;
function veoSheet() {
  const X = S.veo; if (!X) return; const pie = (b = '') => `<div class="row">${b}<button class="btn" data-a="close">Cerrar</button></div>`;
  if (!X.w) return sheet(`<h2>¿Cómo estás?</h2><div class="veoo">${VEOW.map(([k, n, s]) => `<button class="btn" data-a="veow" data-v="${k}"><b>${n}</b><small>${s}</small></button>`).join('')}</div>${pie()}`);
  if (X.i == null) return sheet(`<h2>¿Cuánto tiempo tienes?</h2><div class="veoo">${VEOT.map(([, n], i) => `<button class="btn" data-a="veot" data-v="${i}"><b>${n}</b></button>`).join('')}</div>${pie('<button class="btn" data-a="veob">Atrás</button>')}`);
  const A = veoLista(X.w, X.i, true), B = veoLista(X.w, X.i, false), de = l => l[X.n % l.length];
  sheet(`<h2>Elige una</h2><p class="mut">${VEOW[X.w - 1][1]} · ${VEOT[X.i][1]}</p>${veoFila(de(B), 'Nueva')}${veoFila(de(A), 'Ya la has visto')}${pie(`${Math.max(A.length, B.length) > 1 ? '<button class="btn p" data-a="veon">Otras dos</button>' : ''}<button class="btn" data-a="veob">Cambiar</button>`)}`);
}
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
