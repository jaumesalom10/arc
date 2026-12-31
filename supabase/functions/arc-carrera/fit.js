// Arc: lee el archivo original de una carrera (.fit de Garmin, dentro de un .zip) y lo resume kilómetro a kilómetro.
// Para el resumen solo se usan tiempo, distancia, pulso y altura. La posición se lee aparte, al abrir una carrera (ruta.js).
const dv = b => new DataView(b.buffer, b.byteOffset, b.byteLength);

/* ---------- .zip con un solo .fit: se busca en el índice del final ---------- */
export async function unzip(b) {
  const v = dv(b), txt = (i, n) => new TextDecoder().decode(b.subarray(i, i + n)); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
  for (let i = 0, p = v.getUint32(e + 16, true), n = v.getUint16(e + 10, true); i < n; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('zip'); const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), ln = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
    if (/\.fit$/i.test(txt(p + 46, ln))) {
      if (full > 3e7) throw new Error('grande'); const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = b.subarray(s, s + size); if (how === 0) return raw; if (how !== 8) throw new Error('zip');
      return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    }
    p += 46 + ln + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  throw new Error('sin fit');
}

/* ---------- .fit: solo los registros por segundo (mensaje 20) ---------- */
const F = {253: 't', 3: 'hr', 5: 'd', 2: 'a', 78: 'a2'};
export function leerFit(b, pos = false) {
  const v = dv(b), out = []; if (b.length < 14 || new TextDecoder().decode(b.subarray(8, 12)) !== '.FIT') throw new Error('fit');
  const num = (p, n, le) => { if (n === 1) { const x = v.getUint8(p); return x === 0xff ? null : x; } if (n === 2) { const x = v.getUint16(p, le); return x === 0xffff ? null : x; } if (n === 4) { const x = v.getUint32(p, le); return x === 0xffffffff ? null : x; } return null; };
  let p = b[0], last = null; const end = Math.min(b.length, p + v.getUint32(4, true)), def = {};
  while (p < end) {
    const h = b[p++]; let k = h & 15, off = null;
    if (h & 0x80) { k = (h >> 5) & 3; off = h & 31; }
    else if (h & 0x40) {
      const le = b[p + 1] !== 1, g = v.getUint16(p + 2, le), n = b[p + 4], f = []; p += 5; let size = 0;
      for (let i = 0; i < n; i++, p += 3) { f.push([b[p], size, b[p + 1]]); size += b[p + 1]; }
      if (h & 0x20) { const m = b[p++]; for (let i = 0; i < m; i++, p += 3) size += b[p + 1]; }
      def[k] = {g, le, f, size}; continue;
    }
    const d = def[k]; if (!d) throw new Error('fit'); if (p + d.size > b.length) break;
    const r = {}; for (const [n, o, s] of d.f) if (n === 253 || d.g === 20 && F[n]) r[F[n]] = num(p + o, s, d.le); else if (pos && d.g === 20 && n < 2 && s === 4) { const x = v.getInt32(p + o, d.le); if (x !== 0x7fffffff) r[n ? 'lo' : 'la'] = x * 180 / 2 ** 31; }
    if (r.t == null && off != null && last != null) r.t = (last & ~31) + off + (off < (last & 31) ? 32 : 0);
    if (r.t != null) last = r.t;
    if (d.g === 20 && r.t != null) { const a = r.a2 ?? r.a; out.push({t: r.t, hr: r.hr || null, d: r.d == null ? null : r.d / 100, a: a == null ? null : a / 5 - 500, ...(r.la != null && r.lo != null ? {la: r.la, lo: r.lo} : {})}); }
    p += d.size;
  }
  return out;
}

/* ---------- Resumen: parciales, deriva del pulso y una curva de unos 90 puntos ---------- */
const r0 = x => x == null || !isFinite(x) ? null : Math.round(x);
export function resumir(rec) {
  const R = rec.filter(x => x.d != null).sort((a, b) => a.t - b.t); if (R.length < 60 || R.at(-1).d < 1000) return null;
  // Reloj en marcha: un hueco de más de 15 s sin registros es una pausa y no cuenta.
  let T = 0, D = 0; const P = R.map((x, i) => { const dt = i ? x.t - R[i - 1].t : 0, w = dt > 15 ? 0 : dt; T += w; D = Math.max(D, x.d); return {T, d: D, w, hr: x.hr, a: x.a}; });
  const at = (k, f) => { let lo = 0, hi = P.length - 1; if (f >= P[hi][k]) return P[hi]; while (hi - lo > 1) { const m = (lo + hi) >> 1; P[m][k] < f ? lo = m : hi = m; } const A = P[lo], B = P[hi], q = B[k] === A[k] ? 1 : Math.max(0, (f - A[k]) / (B[k] - A[k])); return {i: hi, T: A.T + (B.T - A.T) * q, d: A.d + (B.d - A.d) * q, a: A.a == null || B.a == null ? B.a : A.a + (B.a - A.a) * q}; };
  const hr = (a, b) => { let s = 0, n = 0; for (const x of P) if (x.T > a && x.T <= b && x.hr) { s += x.hr * x.w; n += x.w; } return n ? s / n : null; };
  const tot = P.at(-1), km = [];
  for (let d = 0; d < tot.d; d += 1000) { const A = at('d', d), B = at('d', Math.min(d + 1000, tot.d)), m = Math.min(1000, tot.d - d); if (m < 200) break; km.push([r0(m), r0(B.T - A.T), r0(hr(A.T, B.T)), A.a == null || B.a == null ? null : r0(B.a - A.a)]); }
  // Deriva: cuánto baja la velocidad por latido de la primera mitad a la segunda, sin los 10 primeros minutos.
  let dv = null; const ini = 600; if (tot.T - ini >= 900) {
    const mid = ini + (tot.T - ini) / 2, half = (a, b) => { const A = at('T', a), B = at('T', b), h = hr(a, b), s = (B.d - A.d) / (b - a); return h && s > 0 ? {p: r0(1000 / s), hr: r0(h), e: s / h} : null; }, x = half(ini, mid), y = half(mid, tot.T);
    if (x && y) dv = {v: Math.round((1 - y.e / x.e) * 1000) / 10, a: [x.p, x.hr], b: [y.p, y.hr]};
  }
  const N = 90, g = []; for (let i = 0; i < N; i++) { const A = at('d', tot.d * i / N), B = at('d', tot.d * (i + 1) / N), s = (B.T - A.T) / (B.d - A.d) * 1000; g.push([r0(hr(A.T, B.T)), isFinite(s) ? Math.min(900, r0(s)) : null, r0(B.a)]); }
  return {d: r0(tot.d), s: r0(tot.T), km, dv, g};
}
