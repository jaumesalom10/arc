# Copia a texto.js las reglas de core.js que entienden lo escrito, para que la voz y la app apunten igual.
# Uso, tras cambiar esa parte de core.js: python3 supabase/functions/arc-extra/hacer-texto.py
import pathlib
aqui = pathlib.Path(__file__).parent; s = (aqui.parents[2] / 'core.js').read_text(encoding='utf8')
a, b = s.index('/* ---------- Entender lo que escribes'), s.index('/* ---------- Derivados')
cab = """// Generado por hacer-texto.py a partir de core.js. No tocar a mano.
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const D = s => new Date(s + 'T12:00:00');
const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const dow = s => (D(s).getDay() + 6) % 7;
const ML = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const cap = s => s[0].toUpperCase() + s.slice(1);
let HOY = iso(new Date()); const today = () => HOY;

"""
fin = """/** Tareas que salen de lo dictado, igual que «Apunta algo» en el General: sin fecha, a hoy. hoy y ahora, en la hora de la persona. */
export function apuntes(txt, hoy, ahora) {
  HOY = hoy;
  return partir(txt).map(x => { const p = parse(x), t = llano(p.text + ' ').match(RELLENO)?.[0].length || 0, text = cap(p.text.slice(t) || p.text); return {text, date: p.solo && p.time < ahora ? add(p.date, 1) : p.date || (p.rep ? null : hoy), time: p.time, end: p.end, rep: p.rep, from: hoy}; });
}
"""
(aqui / 'texto.js').write_text(cab + s[a:b] + fin, encoding='utf8')
