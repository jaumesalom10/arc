// Generado por hacer-texto.py a partir de core.js. No tocar a mano.
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const D = s => new Date(s + 'T12:00:00');
const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const dow = s => (D(s).getDay() + 6) % 7;
const ML = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const cap = s => s[0].toUpperCase() + s.slice(1);
let HOY = iso(new Date()); const today = () => HOY;

/* ---------- Entender lo que escribes ---------- */
const DN = {lunes:0,lun:0,martes:1,mar:1,miercoles:2,mie:2,jueves:3,jue:3,viernes:4,vie:4,sabado:5,sab:5,domingo:6,dom:6};
const DRE = '(lunes|lun|martes|mar|miercoles|mie|jueves|jue|viernes|vie|sabados?|sab|domingos?|dom)';
function parse(line, base = today()) {
  let raw = line.normalize('NFC').trim(), out = {text: raw, date: null, time: null, end: null, rep: null, solo: false};
  const flat = () => [...raw].map(c => c.length > 1 ? c : c.normalize('NFD')[0]).join('').toLowerCase();
  const cut = (m) => { raw = (raw.slice(0, m.index) + ' ' + raw.slice(m.index + m[0].length)); };
  let m, n = flat();
  // Varios días seguidos («lunes, miércoles y viernes») es algo que se repite, aunque no ponga «cada».
  if ((m = n.match(new RegExp(`(?:\\blos )?\\b${DRE}(?:(?:, ?| y | )${DRE})+(?![a-z])`))) && !/\b(cada|todos(?: los)?) $/.test(n.slice(0, m.index))) { out.rep = [...new Set(m[0].split(/[^a-z]+/).map(x => DN[x] ?? DN[x.replace(/s$/, '')]).filter(x => x != null))].sort(); cut(m); n = flat(); }
  if ((m = n.match(new RegExp(`\\b(?:cada|todos los) (dias?|${DRE}(?:(?:, ?| y | )${DRE})*)(?![a-z])`)))) {
    const w = m[1]; out.rep = /^dia/.test(w) ? [0,1,2,3,4,5,6] : [...new Set(w.split(/[^a-z]+/).filter(x => x !== 'y').map(x => DN[x] ?? DN[x.replace(/s$/, '')]).filter(x => x != null))].sort();
    cut(m); n = flat();
  }
  // Franja: «de 10:30 a 18», «de 4 a 6 de la tarde», «10:30-18:00», «a las 4 hasta las 6». «Leer de 10 a 20 páginas» no lo es.
  const H = '([01]?\\d|2[0-3])(?:[:.]([0-5]\\d))?(?: ?h)?(?: y (media|cuarto))?', FIN = `(?: de la (manana|tarde|noche)(?![a-z])|(?=\\s*(?:$|[,.;]|(?:el|los|hoy|manana|pasado|cada|todos|con|en|para|proximo|${DRE})(?![a-z]))))`;
  if ((m = n.match(new RegExp(`\\b(?:de|desde las?) ${H} (?:a|hasta)(?: las?)? ${H}${FIN}`))) || (m = n.match(new RegExp(`\\ba las? ${H} (?:a|hasta) las? ${H}${FIN}`))) || (m = n.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)() ?[-–] ?([01]?\d|2[0-3])[:.]([0-5]\d)()()(?!\d)/))) {
    const mi = (a, b) => a ? +a : b === 'media' ? 30 : b === 'cuarto' ? 15 : 0, tarde = m[7] === 'tarde' || m[7] === 'noche', exacta = /^0|[:.]/.test(m[0].match(/\d\S*/)[0]);
    let a = +m[1] * 60 + mi(m[2], m[3]), b = +m[4] * 60 + mi(m[5], m[6]);
    if (tarde && b < 720) b += 720; if (tarde ? a < 720 && a + 720 < b : !m[7] && !exacta && a && a < 480) a += 720; if (b <= a && b < 720) b += 720;
    if (b > a) { const f = x => pad(Math.floor(x / 60)) + ':' + pad(x % 60); out.time = f(a); out.end = f(b); cut(m); n = flat(); }
  }
  if (out.time) { /* ya tiene franja */ }
  else if ((m = n.match(/(?:\ba las? )?\b([01]?\d|2[0-3])[:.]([0-5]\d)\s?h?\b/)) || (m = n.match(/(?:\ba las? )?\b([01]?\d|2[0-3]) ?h\b/)) || (m = n.match(/\ba las? ([01]?\d|2[0-3])\b(?: (y media|y cuarto|menos cuarto))?(?: de la (manana|tarde|noche))?/))) {
    let h = +m[1], mi = /^\d/.test(m[2] || '') ? +m[2] : m[2] === 'y media' ? 30 : m[2] === 'y cuarto' ? 15 : 0;
    if (m[2] === 'menos cuarto') { h = h ? h - 1 : 23; mi = 45; }
    if (m[3] ? m[3] !== 'manana' && h < 12 : h && h < 8 && !/[:.]|h$/.test(m[0]) || !m[3] && h > 7 && h < 12 && /\bcen(a|ar|amos)\b/.test(n) && !/[:.]|h$/.test(m[0])) h += 12; out.time = pad(h) + ':' + pad(mi); cut(m); n = flat();
  }
  if (!out.rep) {
    const mo = ML.map(x => x.slice(0, 3)).join('|');
    if ((m = n.match(new RegExp(`(?:\\bel )?\\b(\\d{1,2})(?: de)? (${mo})[a-z]*\\b`))) && +m[1] <= 31) {
      const b = D(base); let y = b.getFullYear(); const mm = ML.findIndex(x => x.startsWith(m[2])); let d = `${y}-${pad(mm + 1)}-${pad(m[1])}`;
      if (d < base) d = `${y + 1}-${d.slice(5)}`; out.date = d; cut(m);
    } else if ((m = n.match(/(?:\bel )?\b(\d{1,2})\/(\d{1,2})\b/)) && +m[1] <= 31 && +m[2] <= 12 && +m[2]) {
      let d = `${base.slice(0, 4)}-${pad(m[2])}-${pad(m[1])}`; if (d < base) d = (+d.slice(0, 4) + 1) + d.slice(4); out.date = d; cut(m);
    } else if ((m = n.match(/\bel (?:dia )?(\d{1,2})(?=\s*(?:$|,|(?:con|en|para|a|tengo|hay)(?![a-z])))|^\s*el (\d{1,2})(?! ?(?:de|por|%)(?![a-z]))\b|\bdia (\d{1,2})\b/)) && +(m[1] || m[2] || m[3]) >= 1 && +(m[1] || m[2] || m[3]) <= 31) {
      const x = +(m[1] || m[2] || m[3]), b = D(base); for (let i = 0; i < 4; i++) { const d = new Date(b.getFullYear(), b.getMonth() + i, x, 12); if (d.getDate() === x && iso(d) >= base) { out.date = iso(d); break; } } cut(m);
    } else if ((m = n.match(/\b(?:en|dentro de) (\d{1,3}) (dias?|semanas?)\b/))) { out.date = add(base, +m[1] * (m[2][0] === 's' ? 7 : 1)); cut(m); }
    else if ((m = n.match(/\bpasado manana\b/))) { out.date = add(base, 2); cut(m); }
    else if ((m = n.match(/(?<!por la |de la )\bmanana\b/))) { out.date = add(base, 1); cut(m); }
    else if ((m = n.match(/\bhoy\b/))) { out.date = base; cut(m); }
    else if ((m = n.match(new RegExp(`(?:\\b(?:el |este |proximo )+)?\\b${DRE}\\b(?: que viene| proximo)?`)))) { const t = DN[m[1]] ?? DN[m[1].replace(/s$/, '')]; out.date = add(base, (t - dow(base) + 7) % 7 || 7); cut(m); }
    if (out.time && !out.date) { out.date = base; out.solo = true; }
  }
  raw = raw.replace(/\s+/g, ' ').replace(/^[\s,.-]+|[\s,-]+$/g, '').trim();
  out.text = raw ? cap(raw) : cap(line.trim()); return out;
}

/* Partir lo que se suelta de golpe. Al dictar no hay saltos de línea, así que se corta por frases, por «luego» o «también» y donde empieza otra acción. */
const VERBO = 'llamar|comprar|hacer|ir|enviar|mandar|escribir|pedir|reservar|pagar|recoger|preparar|terminar|acabar|empezar|leer|estudiar|repasar|entregar|limpiar|ordenar|lavar|cocinar|entrenar|correr|quedar|mirar|buscar|revisar|cancelar|renovar|devolver|llevar|traer|sacar|poner|cambiar|arreglar|imprimir|subir|descargar|apuntar|contestar|responder|hablar|preguntar|ver|cenar|comer|desayunar|visitar|felicitar|organizar|planificar|actualizar|instalar|vender|cobrar|ingresar|transferir|montar|recordar|avisar|confirmar|decidir|practicar|grabar|editar|publicar|cortar|echar|tirar|coger|pasar|salir|apuntarse|matricular';
const VPRON = `(?:${VERBO})(?:me|le|les|lo|la|los|las|te|se|nos)?`, NUMS = ['una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];
const RELLENO = /^(?:y |e |luego |despues |tambien |ademas |pues |eh |bueno |vale |a ver |tengo que |tendria que |hay que |habria que |debo |necesito |quiero |me falta |acordarme de |recuerdame (?:que )?|recordar(?:me)? (?:que )?|apuntame |que no se me olvide )+/;
const llano = s => [...s.normalize('NFC')].map(c => c.length > 1 ? c : c.normalize('NFD')[0]).join('').toLowerCase();
function partir(txt) {
  const out = [], V0 = new RegExp(`^(?:${VPRON})(?![a-z])`), PRE = RELLENO;
  const DIAF = new RegExp(`(?:^|\\s)${DRE}$`), HORA = new RegExp(`(?:\\ba las? \\d{1,2}(?:[:.]\\d\\d)?(?: y media| y cuarto| menos cuarto)?|\\b(?:de|desde las?) \\d{1,2}(?:[:.]\\d\\d)? (?:a|hasta)(?: las?)? \\d{1,2}(?:[:.]\\d\\d)?|\\b\\d{1,2}(?:[:.]\\d\\d ?h?| ?h)(?![\\d:.]))(?: de la (?:manana|tarde|noche))?\\s(?!(?:con|en|para|por|el|la|los|las|cada|todos|hoy|manana|pasado|proximo|este|de|del|a|al|y|e|o|h|hasta|que|min|minutos|horas?|paginas|pags?|km|kg|euros|personas|veces|anos|${DRE})(?![a-z]))`, 'g');
  const FECHA1 = new RegExp(`^(?:(?:el |este |los )?${DRE}|hoy|manana|pasado manana|el (?:dia )?\\d{1,2})(?![a-z])`), NO = /(?:^|\s)(?:a|de|para|por|que|sin|el|al|del|la|un|quiero|puedo|debo|voy|vamos|no|o|y|e|en|con|hasta|tras|sobre|como|donde|[a-z]{2,}(?:ar|er|ir)(?:me|lo|la|se)?)$/, words = s => s.trim().split(/\s+/).filter(Boolean).length;
  const marca = s => { const p = parse(s); return !!(p.date || p.rep); }, limpia = s => { s = s.trim().replace(/^[\s,.;:•*–-]+/, ''); const m = llano(s).match(PRE); if (m && s.length > m[0].length) s = s.slice(m[0].length); return s.replace(/[\s,.;]+$/, '').trim(); };
  const listo = s => { s = limpia(s); if (/[\p{L}\d]/u.test(s) && llano(s + ' ').replace(PRE, '')) out.push(s); };
  for (let ln of String(txt).normalize('NFC').split(/\n+/)) {
    ln = ln.replace(new RegExp(`(\\ba las? |\\bhasta las? )(${NUMS.join('|')})(?![a-zñáéíóú])`, 'gi'), (_, a, b) => a + (NUMS.indexOf(b.toLowerCase()) + 1));
    for (const fr of ln.split(/;|[.!?…]+(?=\s|$)|,? +(?:y )?(?:luego|despu[eé]s|tambi[eé]n|adem[aá]s)(?= (?!de(?:l)? ))/i)) {
      // Comas y «y»: solo se corta si detrás empieza otra cosa, para no romper «lunes, miércoles y viernes» ni «leche, huevos y pan».
      let cur = ''; const flush = () => { if (cur.trim()) suelto(cur); cur = ''; };
      for (const p of fr.split(/(,\s*(?:y )?|\s+y\s+)/)) {
        if (/^(,\s*(?:y )?|\s+y\s+)$/.test(p)) { cur += p; continue; }
        const l = llano(p).trim(), left = cur.replace(/(,\s*(?:y )?|\s+y\s+)$/, ''), coma = /,\s*(?:y )?$/.test(cur), sep = cur !== left, nuevo = V0.test(l) || PRE.test(l + ' ') && !/^(y|e) /.test(l) || FECHA1.test(l) && marca(p) && !soloFecha(p) && !DIAF.test(llano(left).trim()) || coma && marca(p) && marca(left) && words(parse(p).text) >= 1 && !soloFecha(p) && !soloFecha(left);
        if (sep && nuevo && (coma ? words(left) >= 1 : words(left) >= 2) && !soloFecha(left) && !/[a-z]{2,}(ar|er|ir)$/.test(coma ? '' : llano(left).trim())) { cur = left; flush(); }
        cur += p;
      }
      flush();
    }
  }
  function soloFecha(s) { const p = parse(s); return !!(p.date || p.rep) && llano(p.text) === llano(s.trim()) || !limpia(s); }
  // Dictado seguido, sin comas: «dentista el martes a las 4 comprar flores llamar a mamá».
  function suelto(s) {
    const f = llano(s), re = new RegExp(`\\s(?=(?:(?:tengo|hay) que )?(?:${VPRON})(?![a-z]))`, 'g'); let m, i = 0;
    while ((m = re.exec(f))) { const a = f.slice(i, m.index); if (words(a) >= 2 && !NO.test(a) && !/[:«"(]\s*$/.test(a) && !soloFecha(s.slice(i, m.index))) { listo(s.slice(i, m.index)); i = m.index; } }
    // «reunión de 10 a 12 gimnasio el martes»: tras una hora, si lo que sigue trae su propia fecha, es otra cosa.
    let q = s.slice(i), h; for (;;) { HORA.lastIndex = 0; const g = llano(q); let c = 0; while ((h = HORA.exec(g))) { const k = h.index + h[0].length, z = parse(q.slice(k)); if ((z.date || z.rep) && !soloFecha(q.slice(0, k))) { c = k; break; } } if (!c) break; listo(q.slice(0, c)); q = q.slice(c); }
    listo(q);
  }
  return out;
}

/** Tareas que salen de lo dictado, igual que «Apunta algo» en el General: sin fecha, a hoy. hoy y ahora, en la hora de la persona. */
export function apuntes(txt, hoy, ahora) {
  HOY = hoy;
  return partir(txt).map(x => { const p = parse(x), t = llano(p.text + ' ').match(RELLENO)?.[0].length || 0, text = cap(p.text.slice(t) || p.text); return {text, date: p.solo && p.time < ahora ? add(p.date, 1) : p.date || (p.rep ? null : hoy), time: p.time, end: p.end, rep: p.rep, from: hoy}; });
}
