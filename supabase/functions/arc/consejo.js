/* ---------- Piezas puras que comparten la app y los avisos del servidor ----------
   supabase/functions/arc/consejo.js es una copia de este archivo con la línea `export` al final (hacer-consejo.sh). No usar aquí nada de fuera. */
// Zonas: cómo se nombra y a qué afecta (p = pierna, e = espalda, t = torso).
const MOL = {rodilla: ['la rodilla', 'p'], gemelo: ['el gemelo', 'p'], aquiles: ['el Aquiles', 'p'], tobillo: ['el tobillo', 'p'], pie: ['el pie', 'p'], muslo: ['el muslo', 'p'], cadera: ['la cadera', 'p'], espalda: ['la espalda', 'e'], hombro: ['el hombro', 't'], brazo: ['el codo o la muñeca', 't']};
const COLOR = ['Verde', 'Ámbar', 'Rojo'];
const juntaY = l => l.join(', ').replace(/, ([^,]*)$/, ' y $1');
const molLista = m => Object.entries(m || {}).filter(([z, n]) => MOL[z] && n > 0).map(([z, n]) => ({z, n, t: MOL[z][0], c: MOL[z][1]}));
/** Qué cambiar de una sesión del plan según la recuperación (g: 0 bien, 1 justa, 2 floja) y las molestias. Solo sugiere: no toca el plan. */
function consejo(s, g, mol = []) {
  const run = s.k === 'run', n = s.n || '', r5 = x => Math.max(20, Math.round(x / 5) * 5), min = s.min || (run ? Math.round((s.km || 5) * 6.5) : 50);
  const bici = /bici/i.test(n), pierna = !run && /pierna|cuerpo completo|casa/i.test(n), torso = !run && /torso|empuje|tir[oó]n|cuerpo completo|casa|brazos/i.test(n);
  const toca = mol.filter(m => run ? m.c !== 't' : m.c === 'e' || (m.c === 'p' ? pierna || bici : torso)), d = Math.max(0, ...toca.map(m => m.n)), q = juntaY(toca.filter(m => m.n === d).map(m => m.t)), dice = toca.filter(m => m.n === d).length > 1 ? ['te duelen', 'te molestan'] : ['te duele', 'te molesta'], G = Math.max(g, d);
  const fuerte = /series|ritmo|cambios|tope/i.test(n), larga = /larga/i.test(n);
  if (s.race) return {g: G, t: d === 2 ? `Hay carrera y ${dice[0]} ${q}. Si te cambia la forma de pisar, no la corras.` : d ? `Hay carrera y ${dice[1]} ${q}. Sal muy tranquilo y para si va a más.` : g ? 'Hay carrera: sal más tranquilo de lo previsto y decide a mitad si aprietas.' : 'Hay carrera. Sal tranquilo y disfrútala.'};
  if (run) {
    if (d === 2) return {g: 2, t: `Hoy no corras: ${dice[0]} ${q}. ${toca.some(m => m.n === 2 && m.c === 'e') ? 'Descansa o sal a andar, si andar no molesta.' : 'Haz torso o bici muy suave, solo si no duele al hacerlo.'}`};
    let t = g === 2 ? (fuerte ? 'Deja lo fuerte para otro día. Hoy, 20 o 30 min muy suaves, o descanso.' : larga ? 'No es día de tirada larga. Pásala a otro día de esta semana y hoy haz 30 min suaves como mucho.' : 'Con 20 min muy suaves o un paseo basta.')
      : g === 1 ? (fuerte ? `Cambia «${n}» por ${Math.min(45, r5(min))} min suaves y deja lo fuerte para otro día.` : larga ? `Recórtala a unos ${s.km ? `${Math.round(s.km * .75)} km` : `${r5(min * .75)} min`}, toda suave.` : 'Hazlo tal cual, sin pasarte de pulso. Si te cuesta, recorta 10 min.')
      : 'Haz la sesión tal cual.';
    if (d === 1) t = g === 2 ? t : (fuerte ? `Cambia «${n}» por ${Math.min(30, r5(min))} min suaves: ${dice[1]} ${q}.` : larga ? `Recórtala a unos ${s.km ? `${Math.round(s.km * .7)} km` : `${r5(min * .7)} min`}: ${dice[1]} ${q}.` : `Ve suave: ${dice[1]} ${q}.`) + ' Si va a más, para y camina.';
    return {g: G, t};
  }
  const base = /bici suave|movilidad/i.test(n) ? (g ? 'Hazla muy suave, o descansa si te lo pide el cuerpo.' : '') : g === 2 ? 'Haz solo el calentamiento y dos series ligeras de cada ejercicio, o descansa.' : g === 1 ? 'Quita una serie de cada ejercicio y no llegues al fallo.' : '';
  if (!d) return {g, t: base || 'Haz la sesión tal cual.'};
  const zona = toca.some(m => m.c === 'e') ? 'peso muerto, sentadilla y remo' : toca.some(m => m.c === 'p') ? (bici && !pierna ? 'la bici' : 'los ejercicios de pierna') : 'los ejercicios que lo cargan';
  return {g: G, t: [base, d === 2 ? `Quita ${zona}: ${dice[0]} ${q}.` : `Con ${zona}, menos peso o intensidad: ${dice[1]} ${q}.`].filter(Boolean).join(' ')};
}
const masD = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const entreD = (a, b) => Math.round((new Date(a + 'T12:00:00Z') - new Date(b + 'T12:00:00Z')) / 864e5);
/** Datos parados: qué reloj lleva más de un día sin mandar nada, o manda el sueño sin variabilidad. k identifica el parón, para poder ocultarlo. */
function relojParado(meta, hoy, ahora) {
  const L = [], oculto = meta.settings?.par || {}, feb = d => { const m = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']; return `${+d.slice(8)} ${m[+d.slice(5, 7) - 1]}`; };
  const F = {garmin: ['Garmin', 'Abre Garmin Connect en el móvil con el reloj cerca.', 'Crea otra clave y pégala en Conectores.'], intervals: ['Amazfit', 'Abre Zepp en el móvil con el reloj cerca. Si allí están tus noches, entra también en Intervals.icu: a veces no llega nada hasta que lo abres.', 'Copia la clave de Intervals.icu en Conectores.']};
  for (const c in F) {
    const m = meta[c], [n, abre, clave] = F[c]; if (!m) continue; const ds = Object.keys(m.days || {}).filter(d => { const x = m.days[d]; return d <= hoy && (x.h || x.vfc || x.fc || x.pasos > 0); }).sort(), u = ds.at(-1), dias = u ? entreD(hoy, u) : 0;
    if (m.err === 'clave') L.push({c, k: `${c}:clave`, dias: 2, t: `${n} ha dejado de entrar: ya no acepta la clave.`, q: clave});
    else if (m.at && ahora - m.at > 864e5) L.push({c, k: `${c}:at${m.at}`, dias: Math.max(2, Math.floor((ahora - m.at) / 864e5)), t: `Arc lleva más de un día sin poder leer ${n}.`, q: 'Pulsa «Actualizar» en Conectores. Si sigue igual, dímelo en el chat.'});
    else if (dias >= 2) L.push({c, k: `${c}:${u}`, dias, t: `${n} no manda datos desde el ${feb(u)}.`, q: abre});
    else if (c === 'intervals') { const N = ds.filter(d => m.days[d].h).reverse(), i = N.findIndex(d => m.days[d].vfc != null); if (i >= 3 && N.slice(i, i + 14).filter(d => m.days[d].vfc != null).length >= 7) L.push({c, k: `vfc:${N[i]}`, dias: i, vfc: 1, t: `El ${n} manda el sueño, pero no la variabilidad desde el ${feb(N[i])}.`, q: 'Mira en Zepp si esas noches la tienen y luego entra en Intervals.icu: a veces no llega hasta que lo abres. Mientras, uso la del Garmin.'}); }
  }
  return L.filter(x => !oculto[x.k]);
}
/** Sueño de las últimas 7 noches contra 7 h por noche. l: horas por noche, con null donde no hay dato. */
function sueno7(l) { const x = l.filter(h => h > 0), n = x.length, tot = x.reduce((a, b) => a + b, 0); return n < 4 ? null : {n, tot, falta: n * 7 - tot}; }
export { COLOR, MOL, consejo, juntaY, molLista, relojParado, sueno7 };
