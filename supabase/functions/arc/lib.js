// Arc: piezas puras del servidor (push cifrado, lectura de calendarios .ics, plan de mañana y calendario de salida).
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
