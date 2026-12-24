# Arc

Planificador personal: un General en mosaico y una página para cada parte del día a día (calendario semanal, entrenos, inversiones, lectura, películas, comida, cuerpo, objetivos) más las que se quieran crear.

- **Web:** GitHub Pages, archivos estáticos. Se instala como app y abre sin conexión.
- **Datos:** Supabase, tabla `arc_items`, filas con `kind` `a3:*`. Las filas de la versión anterior siguen en la tabla y no se usan.
- **Lectura:** lee y escribe en el proyecto de Reading Arc con la cuenta de la persona.
- **Avisos, calendario y conectores:** función `arc` de Supabase. Envía el plan de mañana como notificación, lee calendarios `.ics`, publica el calendario de Arc en un enlace privado y lee Garmin (clave personal), Zepp (por Intervals.icu) y Letterboxd (RSS). Las claves se guardan en `arc_private` y no vuelven a la web.

| Archivo | Qué es |
|---|---|
| `index.html`, `core.js`, `pages.js`, `panel.js`, `entreno.js`, `app.js` | La app |
| `nube.js` | Sesión, sincronización, cola sin conexión, Reading Arc y avisos |
| `sw.js` | Apertura sin conexión y recepción de avisos |
| `config.js` | Direcciones y claves públicas de Supabase |
| `supabase/functions/arc/` | Función del servidor. Se despliega con `verify_jwt` desactivado porque comprueba ella misma quién llama |
| `schema.sql` | Tablas, reglas y reloj |

La versión anterior está en la rama `arc-anterior`.
