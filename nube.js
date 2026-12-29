'use strict';
/* Arc en la web: sesión, datos en Supabase con copia en el dispositivo, Reading Arc y avisos.
   Ofrece a la app la misma interfaz de base de datos que usa dentro de Claude. */
window.ARC_WEB = true;
const NUBE = (() => {
  const C = window.ARC_CONFIG, sb = supabase.createClient(C.supabaseUrl, C.supabaseAnonKey, {auth: {storageKey: 'arc-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false}});
  const ls = {get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del: k => { try { localStorage.removeItem(k); } catch (e) {} }};
  const obj = o => o && typeof o === 'object' && !Array.isArray(o), mix = (a, b) => { const o = {...a}; for (const k in b) o[k] = obj(b[k]) && obj(o[k]) ? mix(o[k], b[k]) : b[k]; return o; };
  const PRE = 'a3:', subs = {}; let uid = null, srv = {}, out = {}, got = false, sending = null, ct, channel, openDb;
  const dbReady = new Promise(r => { openDb = r; });

  /* ---- datos: servidor + pendientes ---- */
  const keep = () => { clearTimeout(ct); ct = setTimeout(() => ls.set('arc-copia:' + uid, srv), 400); };
  const merged = c => { const o = {...(srv[c] || {})}; for (const p in out) { const [k, id] = p.split('/'); if (k !== c) continue; const x = out[p]; if (x.del) delete o[id]; else o[id] = x.full ? x.p : mix(o[id] || {}, x.p); } return o; };
  const emit = c => { if (!got || !subs[c]) return; const o = merged(c); subs[c]({docs: Object.keys(o).map(id => ({id, data: () => o[id]})), metadata: {fromCache: false}}); };
  const all = () => Object.keys(subs).forEach(emit);
  function put(path, x) { const a = out[path]; out[path] = x.del ? {del: true} : a?.del ? {p: x.p, full: true} : a ? {p: mix(a.p, x.p), full: a.full} : x; ls.set('arc-cola:' + uid, out); emit(path.split('/')[0]); sync(); }
  async function push1(path) {
    const x = out[path], [c, id] = path.split('/'), kind = PRE + c, q = () => sb.from('arc_items');
    if (x.del) { const {error} = await q().delete().eq('user_id', uid).eq('kind', kind).eq('id', id); if (error) throw error; if (srv[c]) delete srv[c][id]; }
    else {
      let body = x.p;
      if (!x.full) { const {data, error} = await q().select('body').eq('user_id', uid).eq('kind', kind).eq('id', id).maybeSingle(); if (error) throw error; body = mix(data?.body || {}, x.p); }
      const {error} = await q().upsert({user_id: uid, kind, id, body, updated_at: new Date().toISOString()}); if (error) throw error;
      (srv[c] = srv[c] || {})[id] = body;
    }
    if (out[path] === x) { delete out[path]; ls.set('arc-cola:' + uid, out); } keep();
  }
  function sync() {
    if (sending) return sending; if (!uid) return Promise.resolve();
    return sending = (async () => {
      await null; try { let n = 0; while (Object.keys(out).length && n++ < 400) await push1(Object.keys(out)[0]); note(''); }
      catch (e) { console.warn('Arc: pendiente de subir', e?.message); note(Object.keys(out).length ? 'Sin conexión. Lo que apuntes se queda guardado aquí y se sube solo cuando vuelva.' : ''); clearTimeout(sync.t); sync.t = setTimeout(sync, 20000); }
      finally { sending = null; }
    })();
  }
  const note = t => { if (note.t !== t && typeof banner === 'function' && mode !== 'loading') { note.t = t; banner(t); } };
  async function pull() {
    const o = {}; let from = 0;
    for (;;) { const {data, error} = await sb.from('arc_items').select('kind,id,body').eq('user_id', uid).like('kind', PRE + '%').neq('kind', PRE + 'push').order('kind').order('id').range(from, from + 999); if (error) throw error; data.forEach(r => { const c = r.kind.slice(3); (o[c] = o[c] || {})[r.id] = r.body; }); if (data.length < 1000) break; from += 1000; }
    srv = o; got = true; keep(); all();
  }
  const db = {
    doc: p => ({update: async x => put(p, {p: JSON.parse(JSON.stringify(x))}), set: async x => put(p, {p: JSON.parse(JSON.stringify(x))}), delete: async () => put(p, {del: true})}),
    collection: c => ({onSnapshot: cb => { subs[c] = cb; setTimeout(() => emit(c), 0); return () => { delete subs[c]; }; }})
  };
  function live() {
    channel?.unsubscribe(); channel = sb.channel('arc-' + uid).on('postgres_changes', {event: '*', schema: 'public', table: 'arc_items', filter: 'user_id=eq.' + uid}, m => {
      const r = m.eventType === 'DELETE' ? m.old : m.new; if (!r?.kind?.startsWith(PRE) || r.kind === PRE + 'push') return; const c = r.kind.slice(3);
      if (m.eventType === 'DELETE') { if (srv[c]) delete srv[c][r.id]; } else if (r.body) (srv[c] = srv[c] || {})[r.id] = r.body; keep(); emit(c);
    }).subscribe();
  }
  let lastPull = 0;
  async function fresh(force) { if (!uid || (!force && Date.now() - lastPull < 15000)) return; lastPull = Date.now(); await sync(); try { await pull(); } catch (e) { console.warn(e?.message); if (!got) retry(); } }
  const retry = () => { const v = document.getElementById('view'); if (v) v.innerHTML = '<p>No he podido cargar tus datos. Revisa la conexión.</p><button class="btn p" style="margin-top:14px" id="again">Volver a probar</button>'; document.getElementById('again')?.addEventListener('click', () => fresh(true)); };
  async function enter(user) {
    uid = user.id; S.web.mail = user.email; document.getElementById('login')?.remove();
    out = ls.get('arc-cola:' + uid) || {}; const c = ls.get('arc-copia:' + uid); if (c) { srv = c; got = true; }
    openDb(db); fresh(true); live(); ra.start(); pushState(true);
  }
  function login(msg = '') {
    document.getElementById('login')?.remove(); const d = document.createElement('div'); d.id = 'login';
    d.innerHTML = `<form><h1>Arc</h1><p class="mut">Entra con la misma cuenta que ya usabas en Arc y en el Cuaderno.</p><label>Correo<input type="email" id="lg-m" autocomplete="username" required></label><label>Contraseña<input type="password" id="lg-p" autocomplete="current-password" required></label><p id="lg-e" role="alert" style="color:var(--acct)"></p><button class="btn p">Entrar</button></form>`;
    document.body.append(d); d.querySelector('#lg-e').textContent = msg;
    d.querySelector('form').addEventListener('submit', async e => { e.preventDefault(); const b = d.querySelector('button'), er = d.querySelector('#lg-e'); b.disabled = true; b.textContent = 'Entrando…'; er.textContent = '';
      const {data, error} = await sb.auth.signInWithPassword({email: d.querySelector('#lg-m').value.trim(), password: d.querySelector('#lg-p').value}).catch(x => ({error: x}));
      if (error) { b.disabled = false; b.textContent = 'Entrar'; er.textContent = /invalid/i.test(error.message) ? 'El correo o la contraseña no coinciden.' : 'No he podido conectar. Prueba otra vez.'; } else enter(data.user); });
  }
  async function exit() {
    await sync(); if (Object.keys(out).length && !confirm('Hay cambios sin subir que se perderán. ¿Cerrar sesión igualmente?')) return;
    await pushOff().catch(() => 0); const u = uid; uid = null; channel?.unsubscribe(); await ra.out().catch(() => 0); await sb.auth.signOut({scope: 'local'}).catch(() => 0); clearTimeout(ct); ls.del('arc-copia:' + u); ls.del('arc-cola:' + u); location.reload();
  }

  /* ---- función del servidor ---- */
  async function fn(body, f = 'arc') {
    const {data: {session}} = await sb.auth.getSession(); if (!session) throw new Error('sesión');
    const r = await fetch(C.supabaseUrl + '/functions/v1/' + f, {method: 'POST', headers: {'Content-Type': 'application/json', apikey: C.supabaseAnonKey, Authorization: 'Bearer ' + session.access_token}, body: JSON.stringify(body)}); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'servidor'); return j;
  }

  /* ---- avisos ---- */
  const W = {sup: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, ios: /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), app: navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, perm: window.Notification?.permission || 'default', sub: false, mail: ''};
  const reg = 'serviceWorker' in navigator && location.protocol !== 'file:' ? navigator.serviceWorker.register('sw.js').catch(e => { console.warn(e); return null; }) : Promise.resolve(null);
  const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const sid = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s.endpoint)))].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');
  const keepSub = async s => { const {error} = await sb.from('arc_items').upsert({user_id: uid, kind: PRE + 'push', id: await sid(s), body: {sub: s.toJSON()}, updated_at: new Date().toISOString()}); if (error) throw error; };
  const current = async () => { const r = W.sup && await reg; return r ? r.pushManager.getSubscription() : null; };
  async function pushState(store) { try { const s = await current(); W.perm = Notification.permission; W.sub = !!s && W.perm === 'granted'; if (W.sub && store && uid) await keepSub(s); } catch (e) { console.warn(e?.message); } if (typeof refresh === 'function') refresh(); }
  async function pushOn() {
    const p = await Notification.requestPermission(); W.perm = p; if (p !== 'granted') throw new Error('no');
    await reg; const r = await navigator.serviceWorker.ready, {pub} = await fn({a: 'clave'}); let s = await r.pushManager.getSubscription();
    if (!s) s = await r.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64(pub)});
    await keepSub(s); W.sub = true;
  }
  async function pushOff() { const s = await current(); if (s) { await sb.from('arc_items').delete().eq('user_id', uid).eq('kind', PRE + 'push').eq('id', await sid(s)); await s.unsubscribe(); } W.sub = false; }

  /* ---- Reading Arc: la misma sesión y las mismas tablas que su app ---- */
  const R = C.reading, shared = {getItem: k => { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch (e) { return null; } }, setItem: (k, v) => { try { (sessionStorage.getItem(k) && !localStorage.getItem(k) ? sessionStorage : localStorage).setItem(k, v); } catch (e) {} }, removeItem: k => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }};
  const rb = supabase.createClient(R.url, R.key, {auth: {storageKey: 'ra-auth', storage: shared, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false}});
  const ra = {
    u: null,
    async start() { const k = ls.get('arc-lectura'); if (k) { S.ra = k; refresh(); } await ra.load(); refresh(); },
    async load() {
      const {data: {session}, error: er} = await rb.auth.getSession().catch(e => ({data: {}, error: e})); if (!session) { if (!er && navigator.onLine) { S.ra = null; ls.del('arc-lectura'); } return; } ra.u = session.user.id;
      try {
        const get = async t => { const o = []; for (let f = 0; ; f += 1000) { const {data, error} = await rb.from(t).select('id,data').eq('user_id', ra.u).order('id').range(f, f + 999); if (error) throw error; o.push(...data); if (data.length < 1000) return o; } };
        const [b, s, c] = await Promise.all(['books', 'sessions', 'settings'].map(get)); S.ra = {books: b.map(x => ({...x.data, id: x.id})), sessions: s.map(x => ({...x.data, id: x.id})), settings: c.find(x => x.id === 'main')?.data || {}}; ls.set('arc-lectura', S.ra);
      } catch (e) { console.warn('Reading Arc', e?.message); }
    },
    async login(email, password) { const {error} = await rb.auth.signInWithPassword({email, password}); if (error) throw error; await ra.load(); if (!S.ra) throw new Error('lectura'); },
    async out() { await rb.auth.signOut({scope: 'local'}); S.ra = null; ra.u = null; ls.del('arc-lectura'); },
    // Solo cambia lo que toca: se lee la fila actual y se escriben encima los campos modificados.
    async put(t, id, d) {
      if (!ra.u) throw new Error('sesión'); const l = S.ra[t], old = l.find(x => x.id === id), {id: _, ...next} = d; let data = next;
      if (old) { const {data: r, error} = await rb.from(t).select('data').eq('user_id', ra.u).eq('id', id).maybeSingle(); if (error) throw error; data = {...(r?.data || old)}; for (const k in next) if (JSON.stringify(next[k]) !== JSON.stringify(old[k])) data[k] = next[k]; if (!(r?.data && 'id' in r.data)) delete data.id; }
      const {error} = await rb.from(t).upsert({user_id: ra.u, id, data, updated_at: new Date().toISOString()}); if (error) throw error;
      const row = {...data, id}; if (old) l[l.indexOf(old)] = row; else l.push(row); ls.set('arc-lectura', S.ra);
    }
  };

  window.claude = {use: async n => n === 'db' ? dbReady : null};
  addEventListener('online', () => fresh(true)); addEventListener('offline', () => note('Sin conexión. Lo que apuntes se queda guardado aquí y se sube solo cuando vuelva.'));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { fresh(); pushState(); } });
  addEventListener('DOMContentLoaded', async () => {
    S.web = W; S.ra = null; const {data: {session}} = await sb.auth.getSession().catch(() => ({data: {}}));
    if (session) return enter(session.user);
    // Sin conexión y con la sesión caducada: deja entrar con la copia de este dispositivo.
    const raw = ls.get('arc-auth'); if (raw?.user && !navigator.onLine) return enter(raw.user);
    login();
  });
  return {fn, fresh, sync, pushOn, pushOff, ra, out: exit, sb};
})();
navigator.serviceWorker?.addEventListener('message', e => { if (typeof e.data?.go === 'string' && typeof go === 'function') go(cabLlega(e.data.go)); });
