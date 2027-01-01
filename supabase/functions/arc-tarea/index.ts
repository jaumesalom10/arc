// Arc: aviso a la hora de una tarea. Solo para tareas con av: true, fecha, hora y sin hacer. La llama el reloj de la base de datos
// (arc-tarea en pg_cron, cada 5 min y solo si hoy hay alguna) con el mismo secreto que la función arc.
// Con {ver: 'AAAA-MM-DDTHH:MM'} dice qué mandaría a esa hora, sin mandar nada.
// Si la tarea lleva avAt ('HH:MM'), avisa a esa hora en vez de a la de la tarea (p. ej. una hora antes de salir).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { local, pushHost, seal, vapid } from 'https://raw.githubusercontent.com/jaumesalom10/arc/f292db25447fb50daf02bdd68908a3b16ea3a2b7/supabase/functions/arc/lib.js';

const APP = 'https://jaumesalom10.github.io/arc/';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: {persistSession: false}});
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), {status, headers: {'Content-Type': 'application/json'}});
// deno-lint-ignore no-explicit-any
type Any = any;
const priv = async (id: string) => (await db.from('arc_private').select('v').eq('id', id).maybeSingle()).data?.v as Any;
const M = (x: string) => +x.slice(0, 2) * 60 + +x.slice(3, 5);
const HM = /^\d\d:\d\d$/;

Deno.serve(async req => {
  try {
    const s = (await priv('cron'))?.s, c = req.headers.get('x-arc-cron'); if (!s || c !== s) return json({error: 'no'}, 401);
    const {ver} = await req.json().catch(() => ({})) as Any, {data, error} = await db.from('arc_items').select('user_id,id,body').eq('kind', 'a3:tasks').eq('body->>av', 'true'); if (error) throw error;
    const out: Any[] = [];
    for (const r of (data || []) as Any[]) {
      const t = r.body; if (t.done || !HM.test(t.time || '')) continue;
      const at = HM.test(t.avAt || '') ? t.avAt : t.time;
      const a = (await db.from('arc_items').select('body').eq('user_id', r.user_id).eq('kind', 'a3:meta').eq('id', 'aviso').maybeSingle()).data?.body as Any;
      const [d, h] = ver ? String(ver).split('T') : local(new Date(), a?.tz || 'Europe/Madrid'), late = M(h) - M(at);
      if (t.date !== d || late < 0 || late > 60) continue;
      const subs = ((await db.from('arc_items').select('body').eq('user_id', r.user_id).eq('kind', 'a3:push')).data || []).map((x: Any) => x.body?.sub).filter((x: Any) => x?.endpoint && pushHost(x.endpoint));
      if (ver) { out.push({id: r.id, hora: at, dispositivos: subs.length}); continue; }
      const id = `tarea:${r.user_id}:${r.id}`, k = `${d} ${at}`; if ((await priv(id))?.k === k) continue;
      await db.from('arc_private').upsert({id, v: {k}});
      const keys = await priv('vapid'); let ok = 0;
      const msg = at === t.time ? `Ahora, a las ${t.time}. Toca para abrir Arc y marcarla.` : `A las ${t.time}. Toca para abrir Arc.`;
      for (const sub of subs) try {
        const res = await fetch(sub.endpoint, {method: 'POST', headers: {Authorization: await vapid(sub.endpoint, keys, APP), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '14400', Urgency: 'high'}, body: await seal(sub, JSON.stringify({title: t.text, body: msg, url: APP + '#hoy'})), signal: AbortSignal.timeout(15000)});
        if (res.ok) ok++; else console.warn('aviso', res.status); await res.body?.cancel();
      } catch (e) { console.warn('aviso', e instanceof Error ? e.message : ''); }
      // Si no ha llegado a ningún dispositivo, se vuelve a intentar a los 5 minutos, hasta una hora.
      if (!ok) await db.from('arc_private').upsert({id, v: {k: ''}});
      out.push({id: r.id, ok});
    }
    return json({out});
  } catch (e) { console.error(e instanceof Error ? e.message : 'error'); return json({error: 'servidor'}, 500); }
});
