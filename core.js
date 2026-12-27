'use strict';
/* ---------- Fechas y utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const D = s => new Date(s + 'T12:00:00');
const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const diff = (a, b) => Math.round((D(a) - D(b)) / 864e5);
const dow = s => (D(s).getDay() + 6) % 7;            // 0 = lunes
const mon = s => add(s, -dow(s));
const DL = ['lunes','martes','miércoles','jueves','viernes','sábado','domingo'];
const DS = ['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const ML = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const cap = s => s[0].toUpperCase() + s.slice(1);
const fd = s => `${D(s).getDate()} ${ML[D(s).getMonth()].slice(0, 3)}`;
const num = (n, d = 1) => Number(n || 0).toLocaleString('es-ES', {maximumFractionDigits: d, useGrouping: 'always'});
const mins = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const pace = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const days = n => n === 0 ? 'hoy' : n === 1 ? 'mañana' : n > 0 ? `en ${n} días` : n === -1 ? 'ayer' : `hace ${-n} días`;
let NOW = () => new Date();
const today = () => iso(NOW());
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
const deep = (a, b) => { const o = {...a}; for (const k in b) o[k] = isObj(b[k]) && isObj(o[k]) ? deep(o[k], b[k]) : b[k]; return o; };

/* ---------- Estado y guardado ---------- */
const COLS = ['days', 'tasks', 'habits', 'goals', 'reviews', 'meta', 'chats', 'books', 'films', 'pages', 'bd'];
const S = {tab: 'general', week: null, coach: 'dia', cal: null, draft: {}, busy: {}};
COLS.forEach(c => S[c] = {});
const known = new Set(), ready = new Set(), seen = new Set(), Q = {};
let DB = null, mode = 'loading', SAMPLE = null, MCP = null, stravaState = 'off';

function save(path, patch) {
  const [c, id] = path.split('/');
  S[c][id] = deep(S[c][id] || {}, patch);
  const j = Q[path] || (Q[path] = {p: null, busy: false});
  j.p = deep(j.p || {}, patch); clearTimeout(j.t); j.t = setTimeout(() => flush(path), 350);
}
async function flush(path) {
  const j = Q[path], [c, id] = path.split('/');
  if (!j || j.busy || !j.p || !DB || !ready.has(c)) return;
  j.busy = true; const p = j.p; j.p = null;
  try {
    const ref = DB.doc(path);
    if (known.has(path)) await ref.update(p); else { await ref.set(JSON.parse(JSON.stringify(S[c][id]))); known.add(path); }
    j.fails = 0;
  } catch (e) {
    j.p = deep(p, j.p || {}); j.fails = (j.fails || 0) + 1;
    if (j.fails < 3 && e?.code === 'unavailable') j.t = setTimeout(() => flush(path), 1500 * j.fails);
    else toast('No se ha guardado. Revisa la conexión y vuelve a intentarlo.');
  }
  j.busy = false; if (j.p && !j.fails) flush(path);
}
async function drop(path) {
  const [c, id] = path.split('/'); delete S[c][id]; if (Q[path]) { clearTimeout(Q[path].t); Q[path].p = null; }
  if (DB && known.has(path)) try { await DB.doc(path).delete(); known.delete(path); } catch (e) { toast('No se ha podido borrar.'); }
}
async function boot() {
  const use = async n => { try { return window.claude?.use ? await window.claude.use(n) : null; } catch (e) { return null; } };
  use('sample').then(s => { SAMPLE = s; if (mode !== 'loading') refresh(); });
  DB = await use('db');
  if (!DB) { mode = 'local'; banner('Ahora mismo no puedo guardar: lo que marques se perderá al cerrar. Abre Arc desde tu cuenta de Claude.'); refresh(); }
  else {
    const slow = setTimeout(() => banner('Tus datos tardan en llegar. Revisa la conexión; se cargarán solos.'), 10000);
    COLS.forEach(c => DB.collection(c).onSnapshot(snap => {
      const o = {}; snap.docs.forEach(d => { o[d.id] = d.data(); known.add(c + '/' + d.id); });
      for (const p in Q) if (p.startsWith(c + '/') && Q[p].p) { const id = p.split('/')[1]; o[id] = deep(o[id] || {}, Q[p].p); }
      for (const p in Q) if (p.startsWith(c + '/') && Q[p].busy) { const id = p.split('/')[1]; if (S[c][id]) o[id] = S[c][id]; }
      S[c] = o;
      if (!snap.metadata?.fromCache) { ready.add(c); for (const p in Q) if (p.startsWith(c + '/')) flush(p); }
      seen.add(c); if (ready.size === COLS.length) { clearTimeout(slow); if (window.ARC_WEB) ingest(); }
      if (seen.size === COLS.length) { if (mode !== 'db') { mode = 'db'; banner(''); if (window.ARC_WEB) setTimeout(opened, 1200); use('mcp').then(m => { MCP = m; if (set().strava) syncStrava(); if (set().sheets) syncCartera(); if (set().gcal) syncCal(); refresh(); }); } }
      refresh();
    }, () => { clearTimeout(slow); banner('Se ha perdido la conexión con tus datos. Cierra Arc y vuelve a abrirlo.'); }));
  }
}
const flushAll = () => { for (const p in Q) if (Q[p].p) { Q[p].fails = 0; flush(p); } };
addEventListener('online', flushAll); document.addEventListener('visibilitychange', flushAll);
// En la web, Claude deja los datos en bruto de Strava y de la hoja; aquí se convierten una sola vez.
function ingest() {
  const r = S.meta.raw_strava, c = S.meta.raw_cartera;
  try { if (r?.at > (S.meta.strava?.at || 0)) { const n = r.activities.map(a => ({id: a.id, t: a.start_local, k: a.sport_type, n: a.name, d: Math.round((a.distance ?? a.summary?.distance ?? 0) * 100) / 100, s: a.moving_time ?? a.summary?.moving_time ?? 0, e: a.relative_effort ?? a.summary?.relative_effort ?? 0})), ids = new Set(n.map(a => a.id)); save('meta/strava', {acts: [...n, ...stravaActs().filter(a => !ids.has(a.id))].sort((a, b) => b.t.localeCompare(a.t)), at: r.at}); } } catch (e) { console.warn(e); }
  try { if (c?.at > (S.meta.cartera?.at || 0)) { const k = readCartera(c.v, c.dv, c.rs), tot = Math.round(((k.V || k.pos.reduce((a, p) => a + p.val, 0)) + k.cash) * 100) / 100; if (k.pos.length) { save('meta/cartera', {...k, at: c.at}); save('meta/valor', {d: {[iso(new Date(c.at))]: tot}}); } } } catch (e) { console.warn(e); }
}
const set = () => ({...(S.meta.settings || {})});
const day = d => S.days[d] || {};
function banner(t) { const n = $('#note'); n.hidden = !t; n.textContent = t; }
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 3200); }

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

/* ---------- Derivados ---------- */
const tasksOn = d => Object.entries(S.tasks).map(([id, t]) => ({id, ...t}))
  .filter(t => t.rep ? t.rep.includes(dow(d)) && d >= t.from : t.date === d || (d === today() && !t.done && t.date && t.date < d) || (t.done && t.doneOn === d && t.date !== d && d === today()))
  .map(t => ({...t, ok: t.rep ? !!t.on?.[d] : !!t.done}))
  .sort((a, b) => a.ok - b.ok || !!b.top - !!a.top || (a.time || '99').localeCompare(b.time || '99') || (a.at || 0) - (b.at || 0));
const inbox = () => Object.entries(S.tasks).map(([id, t]) => ({id, ...t, ok: false})).filter(t => !t.rep && !t.date && !t.done).sort((a, b) => !!b.top - !!a.top || (a.at || 0) - (b.at || 0));
const habits = () => Object.entries(S.habits).map(([id, h]) => ({id, ...h})).sort((a, b) => (a.at || 0) - (b.at || 0));
const stravaActs = () => S.meta.strava?.acts || [];
// Garmin manda en lo físico y Zepp (por Intervals) en el descanso. Si el mismo entreno está en dos sitios, se junta por la hora de inicio.
let AC = {s: 0};
const acts = () => {
  const s = S.meta.strava, g = S.meta.garmin?.acts ? S.meta.garmin : S.meta.intervals, p = S.meta.garmin?.acts && S.meta.historia; if (AC.s === s && AC.g === g && AC.p === p) return AC.l;
  const l = stravaActs().map(x => ({...x})), T = x => D(x.t.slice(0, 10)).getTime() + mins(x.t.slice(11, 16)) * 6e4, nw = []; let re = 0, lo = 0, n = 0;
  for (const x of [...(g?.acts || []), ...(p?.acts || []).filter(x => !g.acts.some(y => y.id === x.id))]) { const m = l.find(y => !y.g && Math.abs(T(y) - T(x)) <= 12 * 6e4); if (m) { if (m.e && x.l) { re += m.e; lo += x.l; n++; } Object.assign(m, {...x, ...m, d: m.d || x.d, g: 1, gid: x.id}); } else nw.push(x); }
  const q = n >= 5 ? re / lo : .45; AC = {s, g, p, l: [...l, ...nw.map(x => ({...x, g: 1, e: Math.round((x.l || 0) * q)}))].sort((a, b) => b.t.localeCompare(a.t))}; return AC.l;
};
// Lo anterior a conectar Garmin llega compactado en meta/historia (función arc-carrera): cada día, una lista en este orden.
const HC = ['h', 'n', 'prof', 'rem', 'bed', 'up', 'vfc', 'fc', 'es', 'bb', 'pasos', 'mod', 'vig', 'kcal'];
const pasado = d => { const l = S.meta.historia?.d?.[d]; return l ? Object.fromEntries(HC.map((k, i) => [k, l[i]]).filter(([, v]) => v != null)) : {}; };
const move = d => S.meta.garmin?.days?.[d] || pasado(d), zd = d => S.meta.intervals?.days?.[d] || {};
// Sueño, VFC y pulso en reposo son del Amazfit (Zepp); lo demás, del Garmin. Los relojes no miden igual: las noches que faltan
// salen del Garmin corregidas con la diferencia típica entre los dos (mediana de las noches en común, al menos 14). Las horas no se corrigen.
let AJ = {v: {}};
function ajuste(k) {
  const z = S.meta.intervals, g = S.meta.garmin, p = S.meta.historia; if (AJ.z !== z || AJ.g !== g || AJ.p !== p) AJ = {z, g, p, v: {}}; if (k in AJ.v) return AJ.v[k];
  const l = Object.keys(z?.days || {}).filter(d => z.days[d][k] != null && move(d)[k] != null).map(d => z.days[d][k] - move(d)[k]).sort((a, b) => a - b), n = l.length;
  return AJ.v[k] = k === 'h' || !Object.values(z?.days || {}).some(x => x[k] != null) ? 0 : n < 14 ? null : (l[(n - 1) >> 1] + l[n >> 1]) / 2;
}
const noc = (k, d) => { const a = zd(d)[k]; if (a != null) return a; const b = move(d)[k], x = ajuste(k); return b == null || x == null ? null : b + x; };
const rest = d => ({h: noc('h', d), n: noc('n', d), src: zd(d).h ? 'Amazfit' : move(d).h ? 'Garmin' : '', vfc: noc('vfc', d), fc: noc('fc', d), bb: move(d).bb, prof: zd(d).h ? null : move(d).prof, rem: zd(d).h ? null : move(d).rem});
const actsOn = d => acts().filter(a => a.t.slice(0, 10) === d);
const marked = (h, d) => h.auto && actsOn(d).length ? true : !!day(d).h?.[h.id];
const inWeek = (h, m) => [0,1,2,3,4,5,6].filter(i => marked(h, add(m, i))).length;
function streak(h) {
  const t = today(); let n = 0;
  if (h.n >= 7) { let d = marked(h, t) ? t : add(t, -1); while (marked(h, d) && n < 999) { n++; d = add(d, -1); } return n ? `${n} ${n === 1 ? 'día' : 'días'} seguidos`.replace('1 día seguidos', '1 día') : ''; }
  let m = mon(t); if (inWeek(h, m) < h.n) m = add(m, -7); while (inWeek(h, m) >= h.n && n < 200) { n++; m = add(m, -7); }
  return n ? `${n} ${n === 1 ? 'semana cumplida' : 'semanas seguidas'}` : '';
}
const goals = () => Object.entries(S.goals).map(([id, g]) => ({id, ...g, steps: g.steps || []})).sort((a, b) => (a.ord ?? 99) - (b.ord ?? 99) || (a.due || '9').localeCompare(b.due || '9'));
const north = () => goals().find(g => !g.done && g.top) || goals().filter(g => !g.done && g.due && g.due >= today()).sort((a, b) => a.due.localeCompare(b.due))[0];
// Semana cumplida: en cada objetivo con mínimo, wk[lunes] = true (cumplido) o false (por debajo). Sin marcar = aún no revisada.
const weekly = () => goals().filter(g => !g.done && g.min);
const wkOk = (g, Y) => Object.entries(g.wk || {}).filter(([m, v]) => v === true && add(m, 6).startsWith(String(Y))).length;
const wkLow2 = (g, m) => g.wk?.[add(m, -7)] === false && g.wk?.[add(m, -14)] === false;
const slept = d => { const s = day(d).sleep; if (!s?.bed || !s?.up) return rest(d).h ?? null; let m = mins(s.up) - mins(s.bed); if (m <= 0) m += 1440; return m / 60; };
const hm = h => `${Math.floor(h + 1 / 120)} h ${pad(Math.round(h * 60) % 60)}`;
const isRun = k => /Run/.test(k), isGym = k => /Weight|HighInt|Workout|Crossfit/.test(k);
const kmWeek = m => acts().filter(a => isRun(a.k) && a.t.slice(0, 10) >= m && a.t.slice(0, 10) <= add(m, 6)).reduce((s, a) => s + a.d, 0);

/* ---------- Conectores ---------- */
function load(r, key) { let p = r.payload; if (typeof p === 'string') p = JSON.parse(p); if (!p?.[key]) p = JSON.parse(r.content.find(x => x.type === 'text').text); return p; }
const eurNum = x => { x = String(x ?? ''); const n = parseFloat(x.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.').replace(/-/g, '')); return isNaN(n) ? null : /\(|-/.test(x) ? -n : n; };
function readCartera(v, dv, rs) {
  const h = v.findIndex(r => r[0] === 'Activo' && r[1] === 'Ticker'); if (h < 0) throw new Error('sin tabla');
  const col = n => v[h].indexOf(n), C = {n: 'Activo', tk: 'Ticker', sec: 'Sector', cur: 'Divisa', sh: 'Acciones', avg: 'Precio medio (divisa)', px: 'Precio actual (divisa)', val: 'Valor actual (€)', cost: 'Coste (€)', res: 'Resultado (€)'}, pos = [];
  for (const r of v.slice(h + 1)) { if (!r[1]) break; const o = {}; for (const k in C) { const x = r[col(C[k])]; o[k] = ['n', 'tk', 'sec', 'cur'].includes(k) ? x || '' : eurNum(x); } if (o.val != null) pos.push(o); }
  const lab = (t, m) => { for (const r of m) { const i = r.indexOf(t); if (i >= 0) return r[i + 1]; } };
  const cash = eurNum(lab('Efectivo disponible', v.slice(0, h))) || 0, dr = (dv || []).find(r => r[0] === 'Total mensual') || [];
  const V = eurNum(lab('Posiciones confirmadas', v.slice(0, h))), K = eurNum(lab('Coste confirmado', v.slice(0, h)));
  let sales = null; (rs || []).forEach((r, i) => { const j = r.indexOf('Resultado ventas 2026'); if (j >= 0) sales = eurNum(rs[i + 1]?.[j]); });
  return {pos: pos.sort((a, b) => b.val - a.val), cash, V, K, div: dr.slice(2, 14).map(x => eurNum(x) || 0), divT: eurNum(dr[14]), sales};
}
let sheetState = 'off';
async function syncCartera(ask) {
  const id = S.meta.fuentes?.cartera;
  if (!MCP || !id) { if (ask) toast(id ? 'Google Sheets no está disponible en esta vista.' : 'Falta decirme qué hoja usar. Está en Ajustes, Conexiones.'); return; }
  if (sheetState === 'load') return; sheetState = 'load'; refresh();
  const get = range => MCP.callTool('Google Sheets', 'get_values', {spreadsheetId: id, range}, ask ? {cache: {refresh: true}} : undefined).then(r => load(r, 'values').values);
  try {
    const v = await get('Cartera!A1:S60'), dv = await get('Dividendos!A1:O60').catch(() => null), rs = await get('Resumen!A1:L12').catch(() => null);
    const c = readCartera(v, dv, rs), tot = Math.round(((c.V || c.pos.reduce((a, p) => a + p.val, 0)) + c.cash) * 100) / 100, t = today();
    save('meta/cartera', {...c, at: NOW().getTime()}); if (S.meta.valor?.d?.[t] !== tot) save('meta/valor', {d: {[t]: tot}});
    if (!set().sheets) save('meta/settings', {sheets: true}); sheetState = 'ok';
  } catch (e) { console.warn(e); sheetState = 'err'; if (ask) toast('No he podido leer tu hoja. Prueba otra vez.'); }
  refresh();
}
async function syncBiblio() {
  const id = S.meta.fuentes?.biblioteca; if (!MCP || !id || S.busy.biblio) return toast('La biblioteca no está disponible en esta vista.');
  S.busy.biblio = true; refresh(true);
  try { const v = load(await MCP.callTool('Google Sheets', 'get_values', {spreadsheetId: id, range: 'Biblioteca!A1:F400'}), 'values').values; save('meta/biblio', {b: v.slice(1).filter(r => r[1] && !/no legible/.test(r[1])).map(r => [r[1], r[2] || '', (r[4] || '').replace(/ \(.*/, '')])}); }
  catch (e) { toast('No he podido leer la biblioteca.'); }
  S.busy.biblio = false; refresh(true);
}

/* ---------- Strava ---------- */
async function syncStrava(ask) {
  if (!MCP) { if (ask) toast('Strava no está disponible en esta vista. Ábrelo desde tu cuenta de Claude.'); return; }
  if (stravaState === 'load') return;
  stravaState = 'load'; refresh();
  try {
    const old = stravaActs(), from = add(mon(today()), -7 * 16); let got = [], after, more = true, pages = 0;
    while (more && pages++ < 4) {
      const r = await MCP.callTool('Strava', 'list_activities', {first: 100, range_start: from + 'T00:00:00', use_preferred_units: true, ...(after ? {after} : {})}, ask ? {cache: {refresh: true}} : undefined);
      const p = load(r, 'activities');
      const u = p.value_units?.distance, f = /^mi/.test(u) ? 1.609344 : /^met/.test(u) ? .001 : 1;
      got.push(...p.activities.map(a => ({id: a.id, t: a.start_local, k: a.sport_type, n: a.name, d: Math.round((a.summary?.distance || 0) * f * 100) / 100, s: a.summary?.moving_time || 0, e: a.summary?.relative_effort || 0})));
      more = p.has_next_page; after = p.end_cursor;
    }
    const all = [...old.filter(a => a.t.slice(0, 10) < from), ...got].sort((a, b) => b.t.localeCompare(a.t));
    if (JSON.stringify(all) !== JSON.stringify(old)) save('meta/strava', {acts: all, at: NOW().getTime()});
    if (!set().strava) save('meta/settings', {strava: true});
    S.syncAt = NOW(); stravaState = 'ok';
  } catch (e) { console.warn(e); stravaState = 'err'; if (ask) toast(e?.code === 'server_not_connected' ? 'Conecta Strava en tu cuenta de Claude y vuelve a probar.' : 'No he podido leer Strava. Prueba otra vez.'); }
  refresh();
}

/* ---------- Plan de carrera ---------- */
const PEAK = {10: 12, 21.1: 18, 42.2: 30}, RACE = {10: '10 km', 21.1: 'Media maratón', 42.2: 'Maratón'};
const longest = () => Math.max(0, ...acts().filter(a => isRun(a.k) && a.t.slice(0, 10) >= add(today(), -28)).map(a => a.d));
function makePlan({date, km, runs, gym}) {
  const t = today(), start = dow(t) === 0 ? t : add(mon(t), 7), last = mon(date), N = Math.round(diff(last, start) / 7) + 1;
  if (N < 3) return null;
  const taper = Math.min(km > 40 ? 2 : 1, N - 2), build = N - 1 - taper, peak = PEAK[km];
  const L0 = Math.min(peak, Math.max(5, Math.round(longest() * 1.1 * 2) / 2)), down = i => i % 4 === 3 && i < build - 1;
  let ups = 0; for (let i = 1; i < build; i++) if (!down(i)) ups++;
  const g = ups ? Math.min(2.5, (peak - L0) / ups) : 0; let L = L0, weeks = [], r5 = x => Math.round(x * 2) / 2;
  for (let i = 0; i < N; i++) {
    let long, name = 'Tirada larga fácil';
    if (i < build) { if (i && !down(i)) L += g; long = down(i) ? L * .7 : L; } else long = L * [.65, .42][i - build + (taper < 2 ? 1 : 0)];
    const race = i === N - 1, easy = race ? 4 : Math.min(12, Math.max(3, long * .5));
    const spec = !race && i >= build / 2 && !down(i);
    const rd = {2: [2], 3: [1, 3], 4: [1, 3, 5]}[runs], sess = [];
    rd.forEach((d, k) => sess.push({d, k: 'run', km: r5(easy), n: race ? 'Soltar piernas' : k === 0 && spec ? 'Con bloques a ritmo de carrera' : k === 0 ? 'Fácil con 4 progresivos' : 'Rodaje fácil'}));
    sess.push(race ? {d: dow(date), k: 'run', km, n: RACE[km], race: true} : {d: 6, k: 'run', km: r5(long), n: name});
    ({0: [], 1: [2], 2: [0, 4], 3: [0, 2, 4]}[gym]).slice(0, race ? 1 : 3).forEach((d, k) => sess.push({d, k: 'gym', n: race ? 'Fuerza ligera' : ['Torso', 'Pierna y torso', 'Cuerpo completo'][k]}));
    weeks.push({m: add(start, 7 * i), s: sess.filter(x => !race || x.race || x.d < dow(date) - 1).sort((a, b) => a.d - b.d)});
  }
  return {date, km, runs, gym, top: r5(L), weeks};
}
function planWeek(m) {
  const P = S.meta.plan, w = P?.weeks?.find(x => x.m === m); if (!w) return [];
  const list = w.s.map((s, i) => ({...s, key: m + '-' + i, date: P.mv?.[m + '-' + i] || add(m, s.d)})), pool = acts().filter(a => a.t.slice(0, 10) >= m && a.t.slice(0, 10) <= add(m, 6));
  const fit = (s, a) => s.k === 'run' ? isRun(a.k) : isGym(a.k), used = new Set();
  for (const same of [true, false]) for (const s of list) if (!s.act) { const a = [...pool].reverse().find(a => !used.has(a.id) && fit(s, a) && (!same || a.t.slice(0, 10) === s.date)); if (a) { s.act = a; used.add(a.id); } }
  list.forEach(s => s.ok = !!s.act || !!P.ok?.[s.key]);
  return list;
}


/* ---------- Google Calendar (el mismo que ves en el móvil) ---------- */
let calState = 'off';
async function syncCal(ask) {
  if (!MCP) { if (ask) toast('El calendario no está disponible en esta vista.'); return; }
  if (calState === 'load') return; calState = 'load'; refresh();
  const G = 'Google Calendar', t = today(), from = add(t, -35), to = add(t, 150);
  try {
    if (MCP.permissions?.request) await MCP.permissions.request(['mcp:' + G]).catch(() => 0);
    const d = await MCP.describeTool(G, 'list_events').catch(() => null), P = Object.keys(d?.inputSchema?.properties || {}), pick = (re, def) => P.find(k => re.test(k)) || (P.length ? null : def), inp = {};
    const put = (k, v) => { if (k) inp[k] = v; };
    put(pick(/^(start_?time|time_?min)$/i, 'startTime'), new Date(from + 'T00:00:00').toISOString()); put(pick(/^(end_?time|time_?max)$/i, 'endTime'), new Date(to + 'T00:00:00').toISOString());
    put(pick(/^(page_?size|max_?results)$/i, null), 250); put(pick(/^time_?zone$/i, null), Intl.DateTimeFormat().resolvedOptions().timeZone);
    const r = await MCP.callTool(G, 'list_events', inp, ask ? {cache: {refresh: true}} : undefined);
    let p = r.payload; if (typeof p === 'string') p = JSON.parse(p); if (!p || typeof p !== 'object') p = JSON.parse(r.content.find(x => x.type === 'text').text);
    const L = Array.isArray(p) ? p : p.events || p.items || []; const w = x => typeof x === 'string' ? x : x?.dateTime || x?.date || '';
    const loc = x => { if (!x) return ['', null]; if (x.length <= 10) return [x, null]; const q = new Date(x); return [iso(q), pad(q.getHours()) + ':' + pad(q.getMinutes())]; };
    const ev = L.filter(e => e.status !== 'cancelled').map(e => { const [d, h] = loc(w(e.start || e.startTime)), [, f] = loc(w(e.end || e.endTime)); return {t: String(e.summary || e.title || 'Sin título').slice(0, 140), d, h, f}; }).filter(e => e.d);
    save('meta/gcal', {ev, at: NOW().getTime()}); if (!set().gcal) save('meta/settings', {gcal: true}); calState = 'ok'; if (ask) toast(`${ev.length} eventos del calendario`);
  } catch (e) { console.warn(e); calState = 'err'; if (ask) toast(/server_not/.test(e?.code) ? 'Conecta Google Calendar en tu cuenta de Claude y vuelve a pulsar.' : 'No he podido leer Google Calendar.'); }
  refresh();
}
