# Modo demo de FieldLab

Build de demostración **sin login, sin Supabase y con datos ficticios**, para validar
cambios desde un iPhone antes de autorizar un merge. El build de producción
(`npm run build`) no cambia: el modo demo solo se activa con `--mode demo`.

## Uso

```bash
npm run build:demo     # compila en dist-demo/ y verifica el aislamiento (falla si hay riesgo)
npm run preview:demo   # sirve dist-demo en http://127.0.0.1:4174
npm run dev:demo       # desarrollo con recarga en vivo
```

## Qué es ficticio

- Entrenador `entrenador@demo.invalid` (dominio reservado, no existe).
- Equipos `Primera (demo)` (22 jugadores), `Sub-18 (demo)` (18) y
  `Femenino (demo, sin jugadores)` (0, para estados vacíos). Nombres inventados.
- 42 días de cargas con un microciclo de partido el domingo, wellness de 21 días,
  evaluaciones de sprint y salto, e historial local de Bosco y Goniómetro.
- Perfiles especiales en Primera: jugador que reporta poco, jugador nuevo (10 días),
  pico de carga en la última semana, lesionado (sin cargas en 14 días) y suplente.
- Los datos son deterministas (`demo/seed.js`): mismos ids y valores en cada build;
  las fechas son relativas al día actual.
- `Primera (demo)` reproduce el uso real de hoy: el QR de RPE guarda RPE x 2 en
  `loads.value` y la pantalla Sesión guarda RPE x minutos en la misma columna
  (DEF-01). `Sub-18 (demo)` solo tiene cargas en UA, para comparar.

## Banner y opciones

Un banner amarillo fijo indica "DEMO · datos ficticios · sin conexión a servidores".
El botón **Opciones** permite:

| Escenario | Qué simula |
|---|---|
| Normal | Respuestas inmediatas |
| Red lenta | 2,5 s por consulta (estados de carga) |
| Error al leer | Toda lectura falla (estados de error) |
| Error al guardar | Toda escritura falla (confirmaciones de guardado) |

También abre los formularios públicos simulados (`/hooper/:teamId`, `/rpe/:teamId`,
`/wellness?player_id=...`) y **Restablecer datos de la demo**. Los cambios quedan
solo en el navegador (localStorage, prefijo `fieldlab_`). También se puede elegir el
escenario con `?escenario=normal|lento|error-lectura|error-guardado`.

Para pruebas automatizadas existe además un control sin interfaz: la clave de
sessionStorage `fieldlab_demo_fail_tables` (por ejemplo `loads,wellness`) hace fallar
solo la lectura de esas tablas, para simular un error parcial. Cada lectura queda
registrada en `window.__fieldlabDemoReads` (nombre de la tabla), para comprobar por
ejemplo que un refresco periódico se detuvo.

## Aislamiento de producción (cuatro capas)

1. **Sin cliente real en el bundle**: `scripts/vite-plugin-demo.js` reemplaza
   `src/lib/supabase.js` por `demo/demoSupabase.js` y convierte cualquier import de
   `@supabase/*` en un módulo que falla. Las variables `VITE_SUPABASE_*` se fuerzan a
   vacío en este modo, aunque existan en el entorno.
2. **Content-Security-Policy** en `dist-demo/index.html`: `connect-src` solo permite el
   propio origen, tipografías de Google y los CDN de MediaPipe. El navegador rechaza
   cualquier otra conexión.
3. **Protección en tiempo de ejecución** (`demo/networkGuard.js`): bloquea fetch, XHR,
   WebSocket, EventSource y sendBeacon hacia hosts `*.supabase.*` o rutas
   `/rest|auth|realtime|storage|functions/v1` y lo registra en
   `window.__FIELDLAB_DEMO_BLOCKED__`.
4. **Verificación del build** (`scripts/check-demo-isolation.mjs`, dentro de
   `npm run build:demo`): falla si el bundle contiene hosts o rutas de Supabase, el SDK,
   algo con forma de JWT, o el valor de `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`
   del entorno (se compara sin imprimirlo). El CI compila la demo con variables
   "canario" para comprobarlo ante un error de configuración.

Las pruebas `tests/e2e/isolation.spec.js` verifican las capas 2 y 3 en el navegador.

## Limitaciones conocidas

- **No reproduce RLS ni permisos**: todo corre como el entrenador demo.
- **Es permisiva con columnas y CHECK**: acepta lo que la app escribe aunque el esquema
  versionado lo rechazaría (DEF-18). Un guardado que en la demo funciona puede fallar
  en producción (por ejemplo HooperQR, tipos de evaluación `jump`, `sprint10`, `mobility`).
- Valida UUID como Postgres (error 22P02) y la clave única de wellness (`player_id, date`).
- No expone `.catch()` en el query builder, igual que supabase-js: reproduce DEF-19.
- Cámara, MediaPipe y VBT funcionan solo si el navegador da permiso de cámara y hay
  red hacia los CDN de MediaPipe. No hay video ni mediciones precargadas.
- Las pantallas que hoy no tienen acceso desde la navegación (análisis de salto por
  video, movilidad de tobillo, QR personal) siguen sin acceso en la demo (DEF-09);
  el wellness personal se abre desde Opciones.
- Las tipografías se descargan de Google Fonts, igual que en producción.

## Publicación

La demo **no está publicada**. Publicarla requiere un despliegue (por ejemplo un
proyecto de Vercel separado con `npm run build:demo` y salida `dist-demo`, sin
variables de Supabase), que necesita autorización explícita del dueño.
La demo **nunca** debe servirse desde el mismo origen que producción: «Restablecer datos de la
demo» borra las claves `fieldlab_*` de localStorage de ese origen.

## Publicación permanente (rama demo-validation, proyecto FieldLab Demo)

Esta rama existe solo para publicar la demo en un proyecto de Vercel independiente.
**Nunca se fusiona en main** (su vercel.json omitiría los builds de producción).

- `vercel.json` fuerza `npm ci`, `npm run build:demo:vercel` y la salida `dist-demo`,
  aunque el proyecto esté mal configurado en el panel.
- `scripts/vercel-demo-guard.mjs` corre antes del build y falla si hay variables de
  Supabase o si la rama no es demo-validation. `build:demo` incluye el verificador de
  aislamiento: si falla, no se publica nada.
- `scripts/vercel-demo-ignore.mjs` (Ignored Build Step) construye solo demo-validation en
  un proyecto sin variables de Supabase. En el proyecto de producción la rama se omite,
  así que no genera Previews normales.
- `.github/workflows/demo-publicada.yml` verifica el sitio publicado (bundle, cabeceras y
  red, en Chromium y WebKit) cada vez que Vercel termina un despliegue, usando la URL de
  `demo/deploy-url.txt`.
- Para actualizar la demo: fusionar en esta rama la rama del PR que se quiere mostrar.
