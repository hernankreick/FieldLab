# Defectos conocidos

Registro de defectos detectados en la auditoría. DEF-24 y DEF-19 se corrigen en el PR
apilado `claude/fix-def24-def19` (pendiente de merge); el resto sigue abierto.
Las pruebas que los cubren afirman el comportamiento **correcto** y están marcadas como
fallo esperado: `{ todo: 'DEF-xx' }` en las unitarias (`tests/unit/scientific/`) y
`test.fail(true, 'DEF-xx')` en las E2E (`tests/e2e/`). Mientras el defecto exista, la
suite queda en verde; cuando se corrija, la prueba avisa y se quita la marca.
Una marca solo se quita con la corrección aprobada por el dueño.
Excepción: DEF-01, DEF-18 y DEF-22 solo se anotan en `public-forms`. Esas pruebas no validan
el valor guardado en `loads.value` (pendiente de decidir la escala) ni la persistencia contra
el esquema real; únicamente que el flujo guarda una fila.

Severidad: C crítica · A alta · M media · B baja.

| ID | Sev. | Defecto | Evidencia principal | Prueba |
|---|---|---|---|---|
| DEF-01 | C | RPE (QR, RPE x 2) y sRPE (Sesión, RPE x min) se guardan en la misma columna `loads.value`; Sesión vuelve a leer la sRPE como RPE | `RPEForm.jsx:70-75`, `CargaSesionView.jsx:62-73,124-133` | E2E `public-forms` (anotación) |
| DEF-02 | A | Doble toque en "Guardar sesión" duplica registros | `CargaSesionView.jsx:106-138,314` | E2E `flows` |
| DEF-03 | C | "Sesión guardada" aunque fallen todos los inserts | `CargaSesionView.jsx:124-137` | E2E `flows` |
| DEF-04 | C | Datos ficticios (`src/data/players.js`, `MOCK_HISTORY`, tabla MOCK) mostrados como reales: equipo vacío, error de lectura, carga inicial del Dashboard y del perfil | `Dashboard.jsx:131,150-155,179-181`, `ACWR.jsx:12-17,81`, `PlayerProfile.jsx:376-397` | E2E `flows` (la parte del perfil se corrige con DEF-24) |
| DEF-05 | C | ACWR del Dashboard calculado sobre filas en lugar de una serie diaria | `Dashboard.jsx:168-169` | unit `scientific/acwr` |
| DEF-06 | A | Faltante tratado como 0 o como ACWR 1.0 "óptimo"; sin historial mínimo; EWMA iniciado con el primer valor | `Dashboard.jsx:172`, `calculations.js:21-22`, `storage.js:157` | unit `scientific/acwr`, `dates-storage` |
| DEF-07 | A | Escala de sueño invertida: `composite` suma el sueño sin invertir (7 = excelente) | `schema.sql:44`, `WellnessFormPublic.jsx:5`, `biomechanics.js:47-51` | unit `scientific/wellness` |
| DEF-08 | A | ACWR presentado como predictor individual de lesión | `alerts.js:2,15`, `PlayerProfile.jsx:54-59`, `ACWR.jsx:160` | unit `scientific/acwr` |
| DEF-09 | A | Pantallas sin acceso: análisis de salto por video, movilidad de tobillo, QR personal | `App.jsx:34-49` | documentado |
| DEF-10 | A | Navegación móvil: 10 pestañas, solo 5-6 visibles | `NavBar.jsx:5-16` | E2E `navigation` |
| DEF-11 | A | Contraste insuficiente (`text-slate-500` 3.07:1, `text-slate-600` 1.93:1 sobre `#1e293b`) | 138 y 47 usos | métricas E2E (adjuntas) |
| DEF-12 | A | Sin `viewport-fit=cover` (safe areas en 0); inputs < 16 px provocan zoom en iOS | `index.html:5`, varios inputs | métricas E2E (adjuntas) |
| DEF-13 | A | LSI de salto calculado sobre tiempo de vuelo y no sobre altura | `EvaluacionesView.jsx:99-101` | unit `scientific/jump-lsi` |
| DEF-14 | A | Texto del Bosco atribuye el déficit al lado más fuerte | `BoscoView.jsx:205,1225` | documentado |
| DEF-15 | A | Navette: VAM desplazada 0,5 km/h y VO2 que no es la de Léger 1988 | `calculations.js:101-105` | unit `scientific/aerobic` |
| DEF-16 | M | Interpretación del COD deficit con corte sin fuente; nunca muestra verde | `speed.js:36-38`, `Agilidad.jsx` | unit `scientific/cod` |
| DEF-17 | A | Fechas en UTC (`toISOString`): después de las 21:00 en Argentina se registra el día siguiente | 26 usos | unit `scientific/dates-storage` |
| DEF-18 | C | Esquema versionado y código desalineados (columnas de HooperQR, tipos de evaluación, `players.coach_id`) | `HooperQR.jsx:180-187`, `schema.sql:40-58` | E2E `public-forms` (anotación) |
| DEF-19 | A | `.catch()` sobre el query builder de supabase-js (TypeError) | `PlayerProfile.jsx:441` | E2E `profile`. **Corregido** en `claude/fix-def24-def19` |
| DEF-20 | A | Al cambiar de equipo se conserva el jugador seleccionado del equipo anterior | `Velocidad.jsx:146`, `EvaluacionesView.jsx:300` | documentado |
| DEF-21 | M | Coma decimal ignorada ("75,5" -> 75) | `Agilidad.jsx:23`, `BoscoView.jsx:193` | documentado |
| DEF-22 | A | Escala RPE de 5 puntos x 2 en lugar de CR-10 | `RPEForm.jsx:5-11` | E2E `public-forms` (anotación) |
| DEF-23 | M | Umbrales sin fuente o duplicados; tabla Yo-Yo IR1 incorrecta (código sin uso) | `thresholds.js`, `BoscoView.jsx:15-55`, `calculations.js:39-82` | unit `scientific/aerobic` |
| DEF-24 | C | **El perfil de un jugador real hace caer la app**: `displayAcwr` toma `player.acwr` (inexistente) y `toFixed()` lanza TypeError | `PlayerProfile.jsx:533-534,598` | E2E `profile`. **Corregido** en `claude/fix-def24-def19` |
| DEF-25 | A | El encabezado del Dashboard fuerza un ancho de 397 px: en pantallas de 320-390 px la página es más ancha que la pantalla | `Dashboard.jsx` (encabezado con `shrink-0`) | E2E `navigation` |
| DEF-26 | A | Al cambiar de equipo durante la carga, la respuesta tardía del equipo anterior pisa la vista del nuevo | `Dashboard.jsx:146-186` (sin cancelación) | E2E `flows` |
| DEF-27 | A | El informe PDF individual lee wellness y cargas de localStorage y usa `player.acwr` y `player.eval` de ejemplo, no los datos de Supabase | `pdfGenerator.js:401-437`, `ReportButton.jsx` | documentado |

DEF-24, DEF-25 y DEF-26 se detectaron al construir esta infraestructura (no estaban en
la auditoría inicial). DEF-25 corrige una medición de la Fase 0, que comparaba contra
el ancho de layout ya agrandado e informó "sin desborde".

Seguridad (fuera de este registro, ver el informe de seguridad): lectura anónima de
`players`/`teams` de todos los entrenadores, inserts cruzados entre entrenadores y
credenciales de prueba en el historial público del repositorio.
