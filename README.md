# Arc

Planificador personal: un General (lo de hoy, los mínimos de la semana y el resto en pequeño) y una página para cada parte del día a día (calendario semanal, entrenos, inversiones, lectura, películas, comida, cuerpo, objetivos) más las que se quieran crear.

- **Web:** GitHub Pages, archivos estáticos. Se instala como app y abre sin conexión.
- **Datos:** Supabase, tabla `arc_items`, filas con `kind` `a3:*`. Las filas de la versión anterior siguen en la tabla y no se usan.
- **Lectura:** lee y escribe en el proyecto de Reading Arc con la cuenta de la persona.
- **Avisos, calendario y conectores:** función `arc` de Supabase. Envía el plan de mañana como notificación, lee calendarios `.ics`, publica el calendario de Arc en un enlace privado y lee Garmin (clave personal), Zepp (por Intervals.icu) y Letterboxd (RSS). Las claves se guardan en `arc_private` y no vuelven a la web.

| Archivo | Qué es |
|---|---|
| `index.html`, `core.js`, `pages.js`, `panel.js`, `entreno.js`, `plan.js`, `kms.js`, `graf.js`, `frase.js`, `analisis.js`, `forma.js`, `cabeza.js`, `relieve.js`, `noche.js`, `app.js` | La app. `plan.js` es la pestaña Plan y las cargas; `kms.js`, el análisis de cada carrera; `graf.js`, las gráficas; `frase.js`, la frase grande de cada página y las tarjetas de color por tema; `analisis.js`, la estadística, las relaciones y las conclusiones de Entrenos; `forma.js`, el tablero, la forma y la comparación con la otra maratón; `cabeza.js`, el dolor de cabeza y su resumen (los nombres y las fechas, solo en los datos); `relieve.js`, el recorrido en 3D; `noche.js`, las constantes de la noche y la cafeína |
| `nube.js` | Sesión, sincronización, cola sin conexión, Reading Arc y avisos |
| `sw.js` | Apertura sin conexión y recepción de avisos |
| `config.js` | Direcciones y claves públicas de Supabase |
| `supabase/functions/arc/` | Función del servidor. Se despliega con `verify_jwt` desactivado porque comprueba ella misma quién llama |
| `supabase/functions/arc-carrera/` | Lee de Garmin cada carrera nueva y la resume por kilómetro en `a3:meta/ritmo`. También completa el pasado hasta 400 días, con VO₂ máx y peso, en `a3:meta/historia`. Al abrir una carrera da también su recorrido, en metros desde el centro, y las calles de debajo (OpenFreeMap); se guarda en `arc_private`, nunca en `arc_items` ni en el repositorio. También sin `verify_jwt`, por lo mismo |
| `schema.sql` | Tablas, reglas y reloj |

La versión anterior está en la rama `arc-anterior`.
