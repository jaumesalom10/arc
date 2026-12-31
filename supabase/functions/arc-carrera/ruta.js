// Arc: recorrido de una carrera y calles de alrededor, para dibujarlo en relieve. Todo sale en metros desde el centro del recorrido:
// las coordenadas de verdad no se guardan ni llegan a la app. Mapa: OpenFreeMap, con datos de OpenStreetMap.
import Pbf from 'npm:pbf@3.2.1';
import { VectorTile } from 'npm:@mapbox/vector-tile@1.3.1';

const R = Math.PI / 180, KX = 111320, KY = 110574, r0 = Math.round;

/** Hasta 700 puntos: [x, y, altura, metros, segundos, ppm]. Las pausas de más de 15 s no cuentan, como en fit.js. */
export function trazado(rec) {
  const L = rec.filter(x => x.la != null && x.d != null).sort((a, b) => a.t - b.t); if (L.length < 60 || L.at(-1).d < 500) return null;
  let T = 0, D = 0; const P = L.map((x, i) => { const dt = i ? x.t - L[i - 1].t : 0; T += dt > 15 ? 0 : dt; D = Math.max(D, x.d); return {...x, T, d: D}; });
  const me = f => { let a = Infinity, b = -Infinity; for (const p of P) { a = Math.min(a, f(p)); b = Math.max(b, f(p)); } return (a + b) / 2; }, la = me(p => p.la), lo = me(p => p.lo), c = Math.cos(la * R), n = Math.min(700, P.length), p = []; let alt = P.find(x => x.a != null)?.a ?? 0, hr = null;
  for (let i = 0, k = 0; i < n; i++) { const f = P.at(-1).d * i / (n - 1); while (k < P.length - 1 && P[k].d < f) k++; const x = P[k]; alt = x.a ?? alt; hr = x.hr ?? hr; p.push([r0((x.lo - lo) * KX * c), r0((x.la - la) * KY), Math.round(alt * 10) / 10, r0(x.d), r0(x.T), hr]); }
  return {la, lo, p};
}

// Quita puntos que apenas se apartan de la línea (Douglas-Peucker).
function fina(l, e) {
  if (l.length < 3) return l; const on = new Uint8Array(l.length), S = [[0, l.length - 1]]; on[0] = on[l.length - 1] = 1;
  while (S.length) { const [a, b] = S.pop(), [x, y] = l[a], dx = l[b][0] - x, dy = l[b][1] - y, q = Math.hypot(dx, dy); let m = e, k = -1; for (let i = a + 1; i < b; i++) { const d = q ? Math.abs(dy * (l[i][0] - x) - dx * (l[i][1] - y)) / q : Math.hypot(l[i][0] - x, l[i][1] - y); if (d > m) { m = d; k = i; } } if (k > 0) { on[k] = 1; S.push([a, k], [k, b]); } }
  return l.filter((_, i) => on[i]);
}
const GRANDE = /^(motorway|trunk|primary|secondary)$/, CALLE = /^(tertiary|minor|busway)$/, VERDE = /^(grass|wood)$/;

/** Calles y zonas: c = [grandes, pequeñas], a = agua, v = parques, r = radio. Cada línea es [x, y, x, y…] en metros. */
export async function calles({la, lo, p}) {
  const c = Math.cos(la * R), rad = Math.max(...p.map(q => Math.hypot(q[0], q[1]))), W = r0(rad * 1.25 + 250), tx = (g, z) => (g + 180) / 360 * 2 ** z, ty = (g, z) => (1 - Math.asinh(Math.tan(g * R)) / Math.PI) / 2 * 2 ** z;
  const caja = z => [tx(lo - W / KX / c, z), ty(la + W / KY, z), tx(lo + W / KX / c, z), ty(la - W / KY, z)].map(Math.floor); let z = 14, B = caja(z); while (z > 9 && (B[2] - B[0] + 1) * (B[3] - B[1] + 1) > 16) B = caja(--z);
  const pide = async u => { const q = await fetch(u, {signal: AbortSignal.timeout(20000)}); if (!q.ok) { await q.body?.cancel(); throw new Error('mapa ' + q.status); } return q; };
  const url = (await (await pide('https://tiles.openfreemap.org/planet')).json()).tiles?.[0]; if (!url?.startsWith('https://tiles.openfreemap.org/')) throw new Error('mapa');
  const T = []; for (let x = B[0]; x <= B[2]; x++) for (let y = B[1]; y <= B[3]; y++) T.push([x, y]);
  const o = {c: [[], []], a: [], v: [], r: W}, e = Math.max(4, rad / 500), dentro = l => l.some(q => Math.hypot(q[0], q[1]) < W);
  await Promise.all(T.map(async ([x, y]) => {
    const t = new VectorTile(new Pbf(new Uint8Array(await (await pide(url.replace('{z}', z).replace('{x}', x).replace('{y}', y))).arrayBuffer())));
    const cada = (n, f) => { const l = t.layers[n]; if (l) for (let i = 0; i < l.length; i++) { const q = l.feature(i), d = f(q.properties, q.type); if (d) for (const g of q.loadGeometry()) { const m = fina(g.map(k => { const X = (x + k.x / l.extent) / 2 ** z, Y = (y + k.y / l.extent) / 2 ** z; return [(X * 360 - 180 - lo) * KX * c, (Math.atan(Math.sinh(Math.PI * (1 - 2 * Y))) / R - la) * KY]; }), e); if (m.length > (q.type === 3 ? 3 : 1) && (q.type === 3 || dentro(m))) d.push(m.flatMap(k => [r0(k[0]), r0(k[1])])); } } };
    cada('transportation', (k, g) => g === 2 && k.brunnel !== 'tunnel' && (GRANDE.test(k.class) ? o.c[0] : CALLE.test(k.class) ? o.c[1] : null));
    cada('water', (k, g) => g === 3 && o.a); cada('landcover', (k, g) => g === 3 && VERDE.test(k.class) && o.v);
  }));
  // Tope de tamaño para que abra rápido en el móvil: antes de pasarse, se quedan solo las calles grandes.
  if (o.c[1].reduce((s, l) => s + l.length, 0) > 9e4) o.c[1] = []; return o;
}
