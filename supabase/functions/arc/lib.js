// Arc: piezas puras del servidor (push cifrado, lectura de calendarios .ics, plan de mañana y calendario de salida).
import { COLOR, consejo, juntaY, molLista, relojParado, sueno7 } from './consejo.js';
const te = new TextEncoder();
export const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

/* ---------- Web Push (RFC 8291 y 8292) ---------- */
export async function newKeys() {
  const k = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
  return {pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey)};
}
export async function vapid(endpoint, keys, sub) {
  const key = await crypto.subtle.importKey('jwk', keys.jwk, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
  const head = b64u(te.encode(JSON.stringify({typ: 'JWT', alg: 'ES256'}))), body = b64u(te.encode(JSON.stringify({aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub})));
  const sig = await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, key, te.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${keys.pub}`;
}
async function hkdf(ikm, salt, info, n) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name: 'HKDF', hash: 'SHA-256', salt, info}, k, n * 8));
}
export async function seal(sub, text) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth), salt = crypto.getRandomValues(new Uint8Array(16));
  const me = await crypto.subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']), mine = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, {name: 'ECDH', namedCurve: 'P-256'}, false, []), shared = new Uint8Array(await crypto.subtle.deriveBits({name: 'ECDH', public: uaKey}, me.privateKey, 256));
  const ikm = await hkdf(shared, auth, cat(te.encode('WebPush: info\0'), ua, mine), 32);
  const cek = await hkdf(ikm, salt, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(ikm, salt, te.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: nonce}, aes, cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, ct);
}
// Solo se envía a los servicios de avisos de los navegadores.
export const pushHost = u => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(x.hostname); } catch { return false; } };

/* ---------- Fechas ---------- */
export const DL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const D = s => new Date(s + 'T12:00:00Z');
export const add = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const dow = s => (D(s).getUTCDay() + 6) % 7;
export const mon = s => add(s, -dow(s));
export const local = (date, tz) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(date).map(x => [x.type, x.value])); return [`${p.year}-${p.month}-${p.day}`, `${p.hour}:${p.minute}`]; };

/* ---------- Calendarios .ics ---------- */
export const icsHost = u => { try { const x = new URL(u.replace(/^webcals?:/i, 'https:')); return x.protocol === 'https:' && !x.port && /(^|\.)(calendar\.google\.com|icloud\.com|outlook\.com|outlook\.live\.com|outlook\.office365\.com|office365\.com)$/.test(x.hostname) ? x.href : null; } catch { return null; } };
export function readIcs(ICAL, text, from, to, tz) {
  const root = new ICAL.Component(ICAL.parse(text)), out = [], evs = {};
  for (const z of root.getAllSubcomponents('vtimezone')) try { const t = new ICAL.Timezone(z); if (!ICAL.TimezoneService.has(t.tzid)) ICAL.TimezoneService.register(t.tzid, t); } catch { /* zona rara: se lee como hora local */ }
  const when = t => t.isDate ? [t.toString().slice(0, 10), null] : t.zone === ICAL.Timezone.localTimezone || t.zone?.tzid === 'floating' ? [t.toString().slice(0, 10), t.toString().slice(11, 16)] : local(t.toJSDate(), tz);
  const put = (sum, s, e) => { const [d, h] = when(s), [d2, f] = when(e || s), t = String(sum || 'Sin título').slice(0, 140); if (h) { if (d >= from && d <= to) out.push({t, d, h, f: d2 === d ? f : '23:59'}); } else for (let x = d, i = 0; (x < d2 || !i) && i < 31; x = add(x, 1), i++) if (x >= from && x <= to) out.push({t, d: x, h: null, f: null}); };
  for (const c of root.getAllSubcomponents('vevent')) { if (String(c.getFirstPropertyValue('status')).toUpperCase() === 'CANCELLED' && !c.hasProperty('recurrence-id')) continue; const e = new ICAL.Event(c); (evs[e.uid] = evs[e.uid] || {ex: []})[e.isRecurrenceException() ? 'x' : 'm'] = e; if (e.isRecurrenceException()) evs[e.uid].ex.push(e); else evs[e.uid].m = e; }
  for (const {m, ex} of Object.values(evs)) {
    if (!m) { ex.forEach(e => put(e.summary, e.startDate, e.endDate)); continue; }
    if (!m.isRecurring()) { put(m.summary, m.startDate, m.endDate); continue; }
    ex.forEach(e => m.relateException(e)); const it = m.iterator(); let n, i = 0;
    while ((n = it.next()) && i++ < 6000) { if (n.toString().slice(0, 10) > to) break; if (add(n.toString().slice(0, 10), 1) < from) continue; const o = m.getOccurrenceDetails(n); if (String(o.item.component.getFirstPropertyValue('status')).toUpperCase() !== 'CANCELLED') put(o.item.summary, o.startDate, o.endDate); }
  }
  return out.sort((a, b) => (a.d + (a.h || '')).localeCompare(b.d + (b.h || ''))).slice(0, 1500);
}

/* ---------- Plan de mañana ---------- */
export function sessions(plan, d) { const m = mon(d), w = plan?.weeks?.find(x => x.m === m); return w ? w.s.map((s, i) => ({...s, key: m + '-' + i, date: plan.mv?.[m + '-' + i] || add(m, s.d)})).filter(s => s.date === d && !plan.ok?.[s.key]) : []; }
const num = n => Number(n).toLocaleString('es-ES', {maximumFractionDigits: 1});
export function tomorrow(data, today) {
  const d = add(today, 1), T = Object.values(data.tasks || {}), ev = (data.gcal?.ev || []).filter(e => e.d === d);
  const mine = T.filter(t => t.rep ? t.rep.includes(dow(d)) && (t.from || '') <= d : t.date === d && !t.done), late = T.filter(t => !t.rep && !t.done && t.date && t.date < d), run = sessions(data.plan, d);
  const due = Object.values(data.goals || {}).flatMap(g => [...(g.done ? [] : [{t: g.name, d: g.due}]), ...(g.steps || []).filter(s => !s.ok).map(s => ({t: s.t, d: s.due}))]).filter(x => x.d && x.d >= d && x.d <= add(d, 2));
  const timed = [...ev.filter(e => e.h).map(e => [e.h, e.t]), ...mine.filter(t => t.time).map(t => [t.end > t.time ? `${t.time}–${t.end}` : t.time, t.text])].sort((a, b) => a[0].localeCompare(b[0])).map(x => x.join(' ')), free = mine.filter(t => !t.time).sort((a, b) => !!b.top - !!a.top).map(t => (t.top ? '★ ' : '') + t.text);
  const n = timed.length + free.length + run.length + ev.filter(e => !e.h).length, day = DL[dow(d)][0].toUpperCase() + DL[dow(d)].slice(1) + ' ' + +d.slice(8);
  const lines = [...ev.filter(e => !e.h).map(e => e.t), ...timed, ...run.map(s => s.n + (s.km ? `, ${num(s.km)} km` : '')), ...free], more = lines.length - 6, body = lines.slice(0, 6);
  if (more > 0) body.push(`y ${more} más`);
  due.filter(x => !mine.some(t => t.text === x.t)).slice(0, 2).forEach(x => body.push(`Vence ${x.d === d ? 'mañana' : 'el ' + DL[dow(x.d)]}: ${x.t}`));
  if (late.length) body.push(`${late.length} ${late.length === 1 ? 'atrasada' : 'atrasadas'}: ${(late.find(t => t.top) || late[0]).text}`);
  return {title: n ? `${day}: ${n} ${n === 1 ? 'cosa' : 'cosas'}` : `${day}: sin nada previsto`, body: body.join('\n') || 'Entra y deja escrito lo primero que harás mañana.'};
}

/* ---------- Aviso de la mañana y cierre de la noche ---------- */
const M = t => +t.slice(0, 2) * 60 + +t.slice(3, 5), hm = m => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`; };
const avg = l => l.length ? l.reduce((a, x) => a + x, 0) / l.length : null, dayName = d => { const n = DL[dow(d)]; return n[0].toUpperCase() + n.slice(1) + ' ' + +d.slice(8); };
const HC = ['h', 'n', 'prof', 'rem', 'bed', 'up', 'vfc', 'fc'];
/** Noche de un día: sueño, VFC y pulso, con el mismo criterio que «Cómo llegas hoy» en la app. */
export function night(meta, today) {
  const g = meta.garmin?.days, h = meta.historia?.d, z = meta.intervals?.days || {}, mv = d => g?.[d] || (h?.[d] ? Object.fromEntries(HC.map((k, i) => [k, h[d][i]]).filter(x => x[1] != null)) : {}), zd = d => z[d] || {};
  // El Amazfit manda; lo que le falta sale del Garmin, corregido con la mediana de la diferencia entre los dos (14 noches en común).
  const dif = k => { const l = Object.keys(z).filter(d => z[d][k] != null && mv(d)[k] != null).map(d => z[d][k] - mv(d)[k]).sort((a, b) => a - b), n = l.length; return !Object.values(z).some(x => x[k] != null) ? 0 : n < 14 ? null : (l[(n - 1) >> 1] + l[n >> 1]) / 2; }, aj = {vfc: dif('vfc'), fc: dif('fc')};
  const v = (k, d) => zd(d)[k] ?? (mv(d)[k] == null || aj[k] == null ? null : mv(d)[k] + aj[k]);
  return d => ({h: zd(d).h ?? mv(d).h ?? null, vfc: v('vfc', d), fc: v('fc', d), dos: zd(d).h && mv(d).h && Math.abs(zd(d).h - mv(d).h) > 1.5 ? [zd(d).h, mv(d).h] : null});
}
// Carga de los últimos 7 días contra la media del mes, con el mismo corte que la app: 1 si ha subido un 30 %, 2 si un 50 %.
function carga(meta, today) { const ef = n => (meta?.garmin?.acts || []).filter(a => a.t?.slice(0, 10) > add(today, -n) && a.t.slice(0, 10) <= today).reduce((s, a) => s + (a.l || 0), 0), ch = ef(28) / 4, q = ch >= 22 ? ef(7) / ch : 1; return q > 1.5 ? 2 : q > 1.3 ? 1 : 0; }
/** Semáforo de la mañana: color, por qué y qué cambiar de la sesión de hoy. Las molestias de hoy cuentan; las de ayer solo se preguntan. */
export function light(data, today, rec, run) {
  const mol = molLista(data.days?.[today]?.mol), C = run.map(s => consejo(s, rec.g, mol)), g = Math.max(rec.g, ...C.map(c => c.g)), why = [...rec.why, ...mol.map(m => `${m.n > 1 ? 'te duele' : 'te molesta'} ${m.t}`)];
  return `${COLOR[g]}${g && why.length ? ` (${juntaY(why)})` : ''}. ${run.length ? C.map((c, i) => (run.length > 1 ? run[i].n + ': ' : '') + c.t).join(' ') : g ? 'Hoy no hay entreno en el plan: descansa.' : 'Hoy no hay entreno en el plan.'}`;
}
export function recovery(data, today) {
  const f = night(data.meta || {}, today), r = f(today); if (!r.h && !r.vfc && !r.fc) return null;
  const m28 = k => { const l = Array.from({length: 28}, (_, i) => f(add(today, -i - 1))[k]).filter(x => x != null); return l.length >= 7 ? avg(l) : null; };
  // Una mala racha engaña a la media del mes: también se mira tu normal del último año.
  const racha = (k, s) => { const w = i => { const l = Array.from({length: 7}, (_, j) => f(add(today, -i - j))[k]).filter(x => x != null); return l.length >= 3 ? avg(l) : null; }, y = Array.from({length: 365}, (_, i) => w(i + 28)).filter(x => x != null).sort((a, b) => a - b); if (y.length < 20) return false; const c = y[Math.round((y.length - 1) * (s < 0 ? .1 : .9))]; return [0, 1, 2, 3, 4].every(i => { const x = w(i); return x != null && (s < 0 ? x < c : x > c); }); };
  const mv = m28('vfc'), mf = m28('fc'), a = r.vfc && mv ? r.vfc / mv : null, b = r.fc && mf ? r.fc - mf : null, rv = racha('vfc', -1), rf = racha('fc', 1);
  const pv = a == null ? 0 : a < .85 ? 2 : a < .93 ? 1 : rv ? 1 : 0, pf = b == null ? 0 : b >= 6 ? 2 : b >= 3 ? 1 : rf ? 1 : 0, ps = !r.h ? 0 : r.dos ? 1 : r.h < 6 ? 2 : r.h < 7 ? 1 : 0, pc = carga(data.meta, today), b0 = data.days?.[today]?.body || {}, HK = ['s', 'f', 'e', 'd'], hz = HK.every(k => b0[k]) ? HK.reduce((s, k) => s + b0[k], 0) : 0, pt = hz >= 20 ? 2 : hz >= 15 ? 1 : 0, p = pv + pf + ps + pc + pt - (rv && rf && pv && pf ? 1 : 0), g = p >= 4 ? 2 : p >= 2 ? 1 : 0;
  const why = [pv && 'variabilidad baja', pf && 'pulso alto'].filter(Boolean), sin = a == null && b == null;
  const sleep = r.dos ? `Sueño: ${hm(r.dos[0] * 60)} según el Amazfit y ${hm(r.dos[1] * 60)} según el Garmin.` : r.h ? `Has dormido ${hm(r.h * 60)}${ps === 2 ? ', poco' : ps ? ', algo corto' : ', bien'}.` : '', w = why.length ? ` (${why.join(', ')})` : '';
  const s7 = sueno7(Array.from({length: 7}, (_, i) => f(add(today, -i)).h)), semana = s7 && s7.falta >= 4 ? `En las últimas ${s7.n} noches te faltan ${hm(s7.falta * 60)} para llegar a 7 h de media.` : '';
  return {g, h: r.h, sleep, semana, why: [ps && !r.dos && 'sueño corto', ps && r.dos && 'los relojes no coinciden en el sueño', ...why, pc && 'semana cargada', pt && 'te notas cargado'].filter(Boolean), text: [sleep, sin ? '' : ['Te estás recuperando bien.', `Recuperación justa${w}: entrena sin apretar.`, `Recuperación floja${w}: hoy, suave o descanso.`][g]].filter(Boolean).join(' ')};
}
/** Último día con algo apuntado o entrenado. La lectura llega por meta/pulso, que escribe la app. */
export function lastTouch(data, today) {
  const L = [data.meta?.pulso?.d]; for (const t of Object.values(data.tasks || {})) { if (t.done) L.push(t.doneOn || t.date); for (const d in t.on || {}) if (t.on[d]) L.push(d); }
  for (const [d, x] of Object.entries(data.days || {})) if (x.focus || x.read || x.water || x.mood != null || Object.values(x.h || {}).some(Boolean) || Object.values(x.body || {}).some(Boolean)) L.push(d);
  for (const [d, x] of Object.entries(data.bd?.['cuerpo-supl']?.on || {})) if (Object.values(x || {}).some(Boolean)) L.push(d);
  for (const a of [...(data.meta?.garmin?.acts || []), ...(data.meta?.strava?.acts || [])]) if (a.t && a.s >= (/Weight|HighInt|Workout|Crossfit/.test(a.k || '') ? 480 : 1200)) L.push(a.t.slice(0, 10));
  return L.filter(d => d && d <= today).sort().at(-1) || null;
}
export const idle = (data, today) => { const u = lastTouch(data, today); return u && u !== today ? Math.round((D(today) - D(u)) / 864e5) - 1 : 0; };
const sesMin = s => s.min || (s.k === 'run' ? Math.round((s.km || 5) * 6.4) : 50);
const took = t => { if (t.min) return t.min; if (t.time && t.end > t.time) return M(t.end) - M(t.time); const m = String(t.text || '').toLowerCase().match(/(?:^|[^\d.,])(\d+(?:[.,]\d)?) ?(horas?|minutos?|min)(?![a-zñ])/); return m ? Math.max(10, Math.min(300, Math.round(parseFloat(m[1].replace(',', '.')) * (m[2][0] === 'h' ? 60 : 1)))) : 30; };
/** Minutos que faltan para que quepa el día (0 si cabe). from: minuto desde el que se cuenta. */
export function short(data, d, today, from = 0) {
  const w = data.meta?.settings?.dia || {}, a = Math.max(M(w.a || '09:00'), from), b = M(w.b || '23:00'), T = Object.values(data.tasks || {}), mine = T.filter(t => t.rep ? t.rep.includes(dow(d)) && (t.from || '') <= d && !t.on?.[d] : !t.done && (t.date === d || (d === today && t.date && t.date < d)));
  const fixed = t => t.time && (t.rep || t.date === d), oc = [...(data.meta?.gcal?.ev || []).filter(e => e.d === d && e.h).map(e => [M(e.h), e.f > e.h ? M(e.f) : M(e.h) + 60]), ...mine.filter(fixed).map(t => [M(t.time), M(t.time) + took(t)])].sort((x, y) => x[0] - y[0]);
  let p = a, free = 0; for (const [x, y] of oc) { if (x > p) free += Math.max(0, Math.min(x, b) - p); p = Math.max(p, y); } free += Math.max(0, b - p);
  return Math.max(0, mine.filter(t => !fixed(t)).reduce((s, t) => s + took(t), 0) + sessions(data.meta?.plan, d).reduce((s, x) => s + sesMin(x), 0) - free);
}
export function morning(data, today, now = Date.now()) {
  const T = Object.values(data.tasks || {}), ev = (data.meta?.gcal?.ev || []).filter(e => e.d === today), rec = recovery(data, today), CL = /\b(clases?|universidad|uni|facultad)\b/i, n1 = +today.slice(8) === 1;
  if (idle(data, today) >= 4 && data.meta?.vuelta?.d !== today) return {title: 'Hoy, solo una cosa', body: ['Lee 10 minutos o sal a andar. Lo atrasado está apartado, no se ha borrado nada.', rec?.text].filter(Boolean).join('\n'), url: '#general'};
  const body0 = [], mine = T.filter(t => t.rep ? t.rep.includes(dow(today)) && (t.from || '') <= today && !t.on?.[today] : t.date === today && !t.done), late = T.filter(t => !t.rep && !t.done && t.date && t.date < today), run = sessions(data.meta?.plan, today);
  const fixed = [...ev.filter(e => e.h).map(e => ({h: e.h, f: e.f, t: e.t})), ...mine.filter(t => t.time).map(t => ({h: t.time, f: t.end > t.time ? t.end : null, t: t.text}))].sort((a, b) => a.h.localeCompare(b.h)), cl = fixed.filter(x => CL.test(x.t) && x.f), rest = fixed.filter(x => !cl.includes(x));
  if (rec) body0.push(light(data, today, rec, run), [rec.sleep, rec.semana].filter(Boolean).join(' '));
  const list = [...ev.filter(e => !e.h).map(e => e.t), ...rest.map(x => `${x.h} ${x.t}`), ...run.map(s => s.n + (s.km ? `, ${num(s.km)} km` : '')), ...mine.filter(t => !t.time).sort((a, b) => !!b.top - !!a.top).map(t => t.text)], n = list.length + cl.length, body = body0.filter(Boolean);
  if (cl.length) body.push(`Clase de ${cl[0].h} a ${cl.map(x => x.f).sort().at(-1)}`);
  body.push(...list.slice(0, 5).map(x => '· ' + x)); if (list.length > 5) body.push(`y ${list.length - 5} más`);
  if (late.length) body.push(`${late.length} ${late.length === 1 ? 'atrasada' : 'atrasadas'}: ${(late.find(t => t.top) || late[0]).text}`);
  const due = Object.values(data.goals || {}).flatMap(g => [...(g.done ? [] : [{t: g.name, d: g.due}]), ...(g.steps || []).filter(s => !s.ok).map(s => ({t: s.t, d: s.due}))]).filter(x => x.d && x.d >= today && x.d <= add(today, 2) && !mine.some(t => t.text === x.t)); due.slice(0, 2).forEach(x => body.push(`Vence ${x.d === today ? 'hoy' : 'el ' + DL[dow(x.d)]}: ${x.t}`));
  const f = short(data, today, today); if (f >= 10) body.push(`Ojo: no te cabe todo, te faltan ${hm(f)}.`);
  // Reloj parado: se avisa el segundo día, el cuarto y luego cada siete, para no repetirlo cada mañana. Sin variabilidad, desde la tercera noche.
  const par = relojParado(data.meta || {}, today, now).filter(x => x.vfc ? x.dias === 3 || x.dias % 7 === 0 : x.dias === 2 || x.dias === 4 || x.dias % 7 === 0); par.forEach(x => body.push(`${x.t} ${x.q}`));
  if (!rec && !par.length) body.push('El reloj aún no ha mandado tu noche.'); if (n1) body.push('Ya tienes el resumen del mes pasado en el General.');
  const b = data.days?.[today]?.body || {}, test = !['s', 'f', 'e', 'd'].every(k => b[k]), ay = data.days?.[today]?.mol ? [] : molLista(data.days?.[add(today, -1)]?.mol);
  return {title: n ? `${dayName(today)}: ${n} ${n === 1 ? 'cosa' : 'cosas'}` : `${dayName(today)}: día libre`, body: [...body, ...(test ? [ay.length ? `Toca, haz el test y dime si te sigue molestando ${juntaY(ay.map(m => m.t))}.` : 'Toca y dime cómo estás, son cuatro toques.'] : [])].join('\n'), url: test ? '#test' : '#general'};
}
export function closing(data, today) {
  const T = Object.values(data.tasks || {}), left = T.filter(t => t.rep ? t.rep.includes(dow(today)) && (t.from || '') <= today && !t.on?.[today] : !t.done && t.date && t.date <= today).sort((a, b) => (b.date || '9').localeCompare(a.date || '9') || !!b.top - !!a.top), run = sessions(data.meta?.plan, today).filter(s => !(data.meta?.garmin?.acts || []).some(a => a.t?.slice(0, 10) === today && (s.k === 'run' ? /Run/.test(a.k) && a.s >= 1200 : /Weight|HighInt|Workout|Crossfit/.test(a.k || '') && a.s >= 480)));
  const m = tomorrow({tasks: Object.fromEntries(Object.entries(data.tasks || {}).filter(([, t]) => t.rep || t.date > today)), goals: data.goals, plan: data.meta?.plan, gcal: data.meta?.gcal}, today), names = [...run.map(s => s.n), ...left.map(t => t.text)], n = names.length;
  const man = `Mañana, ${m.title[0].toLowerCase()}${m.title.slice(1)}`, sinPr = dow(today) === 6 && data.reviews && data.meta?.aviso?.rev !== false && !(data.reviews[add(today, 1)]?.pr || []).some(x => x?.t) ? ['Aún no has elegido las tres prioridades de la semana.'] : [];
  if (idle(data, today) >= 4 && data.meta?.vuelta?.d !== today) return {title: 'Con 10 minutos hoy vale', body: `Lee un poco y márcalo en Arc. Lo atrasado sigue apartado.\n${man}`, url: '#general'};
  if (!n) return {title: 'Hoy, todo hecho', body: [...sinPr, man, m.body].join('\n'), url: sinPr.length ? '#prioridades' : '#calendario'};
  return {title: n === 1 ? 'Te queda 1 cosa sin hacer' : `Te quedan ${n} cosas sin hacer`, body: [...names.slice(0, 4).map(x => '· ' + x), ...(n > 4 ? [`y ${n - 4} más`] : []), 'Toca para pasarlas, borrarlas o seguir con ellas.', ...sinPr, man].join('\n'), url: '#cierre'};
}

/* ---------- Calendario de salida: lo de Arc, en el móvil ---------- */
export function feed(data, now = new Date()) {
  const e = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'), stamp = now.toISOString().replace(/[-:]|\.\d+/g, ''), c = s => s.replace(/-/g, ''), BY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], out = [];
  const ev = (id, t, d, h, extra = [], f = null) => out.push('BEGIN:VEVENT', `UID:${id}@arc`, `DTSTAMP:${stamp}`, h ? `DTSTART:${c(d)}T${h.replace(':', '')}00` : `DTSTART;VALUE=DATE:${c(d)}`, ...(h ? [f && f > h ? `DTEND:${c(d)}T${f.replace(':', '')}00` : 'DURATION:PT30M'] : []), `SUMMARY:${e(t)}`, ...extra, 'END:VEVENT');
  for (const [id, t] of Object.entries(data.tasks || {})) { if (t.rep?.length) { let d = t.from; while (!t.rep.includes(dow(d))) d = add(d, 1); ev(id, t.text, d, t.time, [`RRULE:FREQ=WEEKLY;BYDAY=${t.rep.map(i => BY[i]).join(',')}`], t.end); } else if (t.date && !t.done) ev(id, t.text, t.date, t.time, [], t.end); }
  for (const w of data.plan?.weeks || []) w.s.forEach((s, i) => { const k = w.m + '-' + i; if (!data.plan.ok?.[k]) ev('plan-' + k, s.n + (s.km ? ` · ${num(s.km)} km` : ''), data.plan.mv?.[k] || add(w.m, s.d)); });
  for (const [id, g] of Object.entries(data.goals || {})) { if (g.due && !g.done) ev('obj-' + id, g.name, g.due); (g.steps || []).forEach((s, i) => { if (s.due && !s.ok) ev(`paso-${id}-${i}`, s.t, s.due); }); }
  const fold = l => { const b = te.encode(l); if (b.length <= 74) return l; let o = '', n = 0; for (const ch of l) { const k = te.encode(ch).length; if (n + k > 73) { o += '\r\n '; n = 1; } o += ch; n += k; } return o; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Arc//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Arc', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...out, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
