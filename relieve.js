'use strict';
/* ---------- El recorrido de una carrera en relieve, con las calles debajo ----------
   Lo da la función arc-carrera al abrir la carrera: p = [x, y, altura, metros, segundos, ppm], en metros desde el centro, y m = calles.
   Se queda en memoria mientras la app está abierta y no se copia en el dispositivo: es dónde corre la persona. */
const RUTAS = {};
const relieve = a => isRun(a.k) && window.ARC_WEB && /^g\d+$/.test(a.gid || a.id) ? `<div class="r3" data-r="${a.gid || a.id}"><p class="mut">Cargando el mapa. La primera vez tarda unos segundos.</p></div>` : '';
async function pintaRuta() {
  const el = $('#panel .r3'); if (!el) return; const id = el.dataset.r;
  try { const r = RUTAS[id] || await NUBE.fn({ruta: id}, 'arc-carrera'); if (r.error) throw new Error(r.error); if (r.m) RUTAS[id] = r; if (!el.isConnected) return; if (r.p?.length > 20) rutaVista(el, r); else el.outerHTML = '<p class="mut">El reloj no guardó la posición en esta carrera.</p>'; }
  catch (e) { console.warn('ruta', e?.message); if (el.isConnected) el.outerHTML = '<p class="mut">No he podido cargar el mapa. Vuelve a abrir la carrera cuando tengas conexión.</p>'; }
}
function rutaVista(el, {p, m}) {
  el.innerHTML = `<canvas class="r3m" role="img" aria-label="Recorrido en relieve, coloreado por ritmo"></canvas><div class="r3l"><span></span><i></i><span></span></div><canvas class="r3p" role="img" aria-label="Perfil de altitud"></canvas><div class="facts r3f"></div><p class="mut sm"></p>`;
  const [M, P] = el.querySelectorAll('canvas'), [l1, l2] = el.querySelectorAll('.r3l span'), F = el.querySelector('.r3f'), n = p.length, L = p[n - 1][3], W = Math.max(100, Math.min(250, L / 20));
  // Ritmo de cada punto: la media de unos 250 m a cada lado.
  const rt = p.map((a, i) => { let j = i, k = i; while (j > 0 && a[3] - p[j][3] < W) j--; while (k < n - 1 && p[k][3] - a[3] < W) k++; return (p[k][4] - p[j][4]) / Math.max(1, p[k][3] - p[j][3]) * 1000; });
  const len = cuantil(rt, .95), rap = cuantil(rt, .05), zs = p.map(a => a[2]), lo = Math.min(...zs), hi = Math.max(...zs), rad = Math.max(50, ...p.map(a => Math.hypot(a[0], a[1])));
  // El relieve se exagera para que se vea, pero en un recorrido llano no se inventan montañas.
  const ex = Math.min(rad * .34 / Math.max(1, hi - lo), rad * .02), pie = rad * .05;
  const css = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim(), INK = css('--ink'), MUT = css('--mut'), ACC = css('--acct');
  const A = [29, 74, 148], B = [63, 140, 255], C = [234, 243, 255], mez = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), col = (v, o = 1) => { const t = tope((len - v) / Math.max(1, len - rap), 0, 1); return `rgba(${t < .5 ? mez(A, B, t * 2) : mez(B, C, t * 2 - 1)},${o})`; };
  const lienzo = c => { const r = c.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * q), h = Math.round(r.height * q); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const x = c.getContext('2d'); x.setTransform(q, 0, 0, q, 0, 0); x.clearRect(0, 0, r.width, r.height); return [x, r.width, r.height, q]; };
  let giro = -.5, cur = Math.round(n * .3), pide = 0; const S = document.createElement('canvas');
  function mapa() {
    const [x, w, h, q] = lienzo(M), s = Math.min(w / 2.1, h / 1.42) / rad, cg = Math.cos(giro), sg = Math.sin(giro), D3 = rad * 4.2, cy = h * .55;
    const pr = (a, b, z) => { const u = a * cg - b * sg, v = a * sg + b * cg, f = D3 / (D3 + v * .8); return [w / 2 + u * s * f, cy - (v * .55 + z * .84) * s * f, v]; };
    if (m?.c) {
      // El suelo va en su propio lienzo para poder desvanecer los bordes.
      if (S.width !== M.width || S.height !== M.height) { S.width = M.width; S.height = M.height; } const y = S.getContext('2d'); y.setTransform(q, 0, 0, q, 0, 0); y.clearRect(0, 0, w, h);
      const traza = l => { for (const k of l) for (let i = 0; i < k.length; i += 2) { const [a, b] = pr(k[i], k[i + 1], 0); i ? y.lineTo(a, b) : y.moveTo(a, b); } };
      for (const [l, c] of [[m.v, '#16241d'], [m.a, '#10253d']]) for (const k of l || []) { y.beginPath(); traza([k]); y.fillStyle = c; y.fill('evenodd'); }
      y.lineJoin = 'round'; for (const [l, c, g] of [[m.c[1], '#2b3136', .8], [m.c[0], '#4a5259', 1.5]]) { y.beginPath(); traza(l); y.strokeStyle = c; y.lineWidth = g; y.stroke(); }
      y.save(); y.globalCompositeOperation = 'destination-in'; y.translate(w / 2, cy); y.scale(1, .62); const R0 = Math.min(m.r * s, w * .62), g = y.createRadialGradient(0, 0, R0 * .6, 0, 0, R0); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); y.fillStyle = g; y.fillRect(-w, -h * 2, w * 2, h * 4); y.restore();
      x.drawImage(S, 0, 0, w, h);
    }
    const Q = p.map(a => [pr(a[0], a[1], 0), pr(a[0], a[1], pie + (a[2] - lo) * ex)]), O = Array.from({length: n - 1}, (_, i) => i).sort((a, b) => Q[b][0][2] - Q[a][0][2]); x.lineCap = 'round';
    for (const i of O) { const [a, b] = Q[i], [c, d] = Q[i + 1]; x.fillStyle = col(rt[i], .3); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(d[0], d[1]); x.lineTo(c[0], c[1]); x.fill(); x.strokeStyle = col(rt[i]); x.lineWidth = 2.4; x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(d[0], d[1]); x.stroke(); }
    if (Math.hypot(p[cur][0] - p[0][0], p[cur][1] - p[0][1]) > rad * .15) { const [a, b] = Q[0][1]; x.font = '600 13px ' + css('--b'); x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = '#0b0c0d'; x.fillStyle = INK; x.strokeText('Salida', tope(a, 26, w - 26), b - 10); x.fillText('Salida', tope(a, 26, w - 26), b - 10); }
    const [a, b] = Q[cur]; x.strokeStyle = x.fillStyle = ACC; x.lineWidth = 2; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); x.beginPath(); x.arc(b[0], b[1], 6, 0, 7); x.fill();
  }
  function perfil() {
    const [x, w, h] = lienzo(P), X = d => 4 + d / L * (w - 8), al = Math.max(8, hi - lo), Y = z => h - 24 - (z - lo) / al * (h - 46), paso = L > 2e4 ? 10 : L > 8000 ? 2 : 1;
    x.beginPath(); p.forEach((a, i) => i ? x.lineTo(X(a[3]), Y(a[2])) : x.moveTo(X(a[3]), Y(a[2]))); x.strokeStyle = '#3f8cff'; x.lineWidth = 2; x.stroke(); x.lineTo(X(L), h - 20); x.lineTo(X(0), h - 20); x.fillStyle = 'rgba(63,140,255,.14)'; x.fill();
    x.fillStyle = MUT; x.font = '13px ' + css('--b'); for (let k = 0; k * 1000 <= L; k += paso) { x.textAlign = !k ? 'left' : X(k * 1000) > w - 22 ? 'right' : 'center'; x.fillText(k ? k + ' km' : 'Altitud', X(k * 1000), h - 4); }
    const a = p[cur]; x.strokeStyle = x.fillStyle = ACC; x.lineWidth = 1.5; x.beginPath(); x.moveTo(X(a[3]), 6); x.lineTo(X(a[3]), h - 20); x.stroke(); x.beginPath(); x.arc(X(a[3]), Y(a[2]), 5, 0, 7); x.fill();
  }
  const dato = () => { const a = p[cur]; F.innerHTML = [[num(a[3] / 1000), 'km'], [pace(rt[cur]), 'min por km'], a[5] && [a[5], 'pulsaciones'], ['+' + num(a[2] - lo, 0), 'm sobre lo más bajo']].filter(Boolean).map(([b, t]) => `<div><b>${b}</b><span>${t}</span></div>`).join(''); };
  const todo = () => { if (!pide) pide = requestAnimationFrame(() => { pide = 0; if (!el.isConnected) return; mapa(); perfil(); dato(); }); };
  l1.textContent = pace(len) + ' por km'; l2.textContent = pace(rap);
  el.lastElementChild.innerHTML = `Arrastra el mapa para girarlo y pasa el dedo por el perfil para recorrerlo. Entre lo más bajo y lo más alto hay ${num(hi - lo, 0)} m; en el dibujo, la altura va aumentada.${m?.c ? ' Mapa: <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>, © OpenMapTiles, datos de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>.' : ' Las calles no han cargado; vuelve a abrirla más tarde.'}`;
  let x0 = null; M.onpointerdown = e => { x0 = e.clientX; M.setPointerCapture(e.pointerId); }; M.onpointermove = e => { if (x0 != null) { giro += (e.clientX - x0) * .008; x0 = e.clientX; todo(); } }; M.onpointerup = M.onpointercancel = () => { x0 = null; };
  P.onpointermove = P.onpointerdown = e => { if (e.pointerType !== 'mouse' && !e.buttons) return; const r = P.getBoundingClientRect(), d = (e.clientX - r.left - 4) / (r.width - 8) * L, k = p.findIndex(a => a[3] >= d); cur = k < 0 ? n - 1 : k; todo(); };
  new ResizeObserver(todo).observe(el); todo();
}
