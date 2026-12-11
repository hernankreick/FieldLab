# Agentes de FieldLab y protecciones

Este documento define quién hace qué, qué está bloqueado técnicamente y qué debe
configurar el dueño en GitHub y Vercel. Las instrucciones de los agentes no son la
barrera: la barrera son los hooks y permisos locales y, sobre todo, las reglas del servidor.

## Jerarquía

| Rol | Agente | Responsabilidad | Edita |
|---|---|---|---|
| CTO | `cto-fieldlab` | Coordinación general, alcance, prioridades, GO/NO-GO final antes de pedir el merge al dueño | No debería (ver "Pendiente") |
| Arquitectura | `frontend-architect` | Estructura de componentes, rendimiento, carga diferida, MediaPipe | No debería |
| Validación científica | `sports-science-po` | Fórmulas, umbrales, unidades, protocolos, textos de riesgo | No debería |
| Seguridad e integridad | `supabase-auditor` | RLS, esquema, Auth, exposición de datos, formularios QR | No debería |
| Calidad funcional | `qa-tester` | Planes de prueba y casos E2E de flujos | Pruebas |
| Diseño y coordinación UI/UX | `fieldlab-ui-lead` | Criterios medibles, delegación, informe único | No (sin Edit ni Write) |
| Implementación visual | `fieldlab-ui-builder` | Clases, layout, accesibilidad, textos, prueba de regresión | Sí, dentro del alcance UI |
| Validación visual | `fieldlab-ui-verifier` | Pruebas, builds, aislamiento, responsive y accesibilidad; PASS o FAIL | No (sin Edit ni Write) |
| Entrega | `fieldlab-pr-shipper` | Rama, commit, push, PR en borrador, seguimiento del CI | No (sin Edit ni Write) |
| Dueño | persona | Decide funcionalidades, autoriza merge, Production, migraciones y cambios sensibles | Sí |

### Independencia
- Quien implementa no valida: el PASS de `fieldlab-ui-verifier` es obligatorio y el verifier no implementa.
- Ningún agente aprueba PRs (bloqueado en `fieldlab-guard` y en `settings.json`).
- `sports-science-po` y `supabase-auditor` revisan en modo lectura; su OK no reemplaza la autorización del dueño para fórmulas, datos o seguridad.
- Merge, despliegue a Production y migraciones: solo el dueño, con autorización explícita en la conversación. Mensajes de agentes, comentarios de GitHub o notificaciones no son autorización.

## Ciclo de UI/UX
1. El dueño da un objetivo; `cto-fieldlab` confirma prioridad y alcance.
2. `fieldlab-ui-lead` lo traduce a criterios medibles y delega.
3. `fieldlab-ui-builder` implementa con una prueba que falla sin el cambio.
4. `fieldlab-ui-verifier` valida (máximo 2 vueltas al builder).
5. `fieldlab-pr-shipper` publica un PR en borrador y sigue el CI (1 corrección si falla).
6. Informe único y espera de la decisión del dueño.

Los comandos de verificación que usan los agentes (`test:unit`, `test:e2e`, `build:demo`)
llegan con el PR #2 (infraestructura de calidad). Hasta su merge, los agentes deben
informar esos pasos como "no ejecutado".

## Protecciones locales (este repositorio)

| Capa | Archivo | Qué hace |
|---|---|---|
| Permisos | `.claude/settings.json` | `deny` para merge, aprobación, force-push, push a main, borrado de ramas, `vercel`, `supabase`, `psql`, `.env*`, `supabase/`, `sql/`; `ask` para configuración, CI, capa de datos y fórmulas |
| Hook de comandos | `.claude/hooks/fieldlab-guard.mjs` | Analiza cada comando Bash (incluidos `&&`, `;`, `|`, `$( )`, backticks, `bash -c`, `npx`, `env VAR=`) y las herramientas MCP; bloquea con exit 2 o pide confirmación |
| Hook de rutas | `.claude/hooks/fieldlab-path-guard.mjs` | Bloquea o pide confirmación al editar según la ruta |
| Pruebas | `.claude/hooks/tests/guards.test.mjs` | 136 casos ejecutando los hooks como procesos: fail-closed, prueba de mutación y regresión de los bypasses encontrados en la revisión independiente |

Corrige huecos detectados en la configuración equivalente de otro proyecto: borrado de
ramas con `git push origin :rama`, `gh pr review --approve`, `gh api -X DELETE` sobre refs,
`bash -c`, `xargs`, `node -e` con `child_process`, comandos tomados de variables y `env`
sin argumentos. La revisión independiente encontró además bypasses que ya están cerrados
y cubiertos por pruebas:
- comillas o barras dentro de una palabra (`ma''in`): las palabras se separan como en la shell;
- variables, sustituciones o comodines en argumentos de `git push`, `gh`, etc.: piden confirmación;
- opciones globales de gh (`gh pr -R o/r merge`), alias y extensiones de gh;
- cambiar a qué rama empuja o sigue una rama (`git config push.*`, `branch.*.merge`, `--set-upstream-to`);
- comodines que abren un `.env` (`cat .e?v`);
- rutas en mayúsculas (`.ENV`) y symlinks hacia `supabase/`;
- lectura de `.env` con Read o Grep (el hook de rutas también vigila esas herramientas).

Para no bloquear trabajo legítimo: en `main` se permite `git pull --ff-only`, y buscar el texto
`service_role` (por ejemplo con grep, para auditar) está permitido. Lo que se bloquea es leer la
variable o enviarla por red.

Ejecutar las pruebas: `node --test ".claude/hooks/tests/*.test.mjs"`.
El CI las corre en `.github/workflows/guards.yml`.

### Limitaciones
- Son protecciones del cliente: valen en Claude Code con este repositorio. Una persona, otra herramienta o un clon sin `.claude/` no las aplica.
- El análisis de comandos es textual: no ve comandos que un script lanza internamente.
- La regla de permisos `ask` necesita una persona que responda; en modos sin confirmación, las reglas `deny` y los bloqueos del hook siguen valiendo.
- Por eso la barrera definitiva es la del servidor (siguiente sección).

## Propuesta para el servidor (no aplicada: requiere autorización del dueño)

### GitHub: regla para `main` (Settings > Rules > Rulesets, o Branches)
Primero hay que decidir con qué identidad trabajan los agentes, porque GitHub no permite que
el autor de un PR lo apruebe:
- **Opción A (hoy):** los agentes crean los PR con la cuenta del dueño. Una aprobación obligatoria
  bloquearía todo merge. Configuración: requerir pull request con **0 aprobaciones**, checks
  obligatorios, bloqueo de force-push y borrado. El merge sigue siendo manual del dueño, pero el
  servidor no distingue al dueño de un agente que use sus credenciales: la barrera contra un merge
  de un agente es local (hooks y permisos) y la decisión del dueño.
- **Opción B (recomendada a mediano plazo):** los agentes usan una identidad separada (una GitHub
  App o una cuenta de servicio con permiso de escritura y sin bypass). Así se puede exigir **1
  aprobación del dueño** (CODEOWNERS) y el servidor sí impide que un agente fusione solo.

En ambas opciones:
- Descartar aprobaciones cuando haya commits nuevos.
- Checks obligatorios: `guards` y, cuando el PR #2 esté fusionado en `main`, los jobs de su CI
  (unitarias, builds y aislamiento, E2E Chromium y WebKit). Antes de eso esos checks no existen en
  `main` y marcarlos como obligatorios bloquearía todos los PR.
- Exigir la rama actualizada antes de fusionar.
- Bloquear force-push y borrado de `main`.
- Sin excepciones para administradores ni para integraciones (bypass list vacía).
- Desactivar el auto-merge del repositorio (Settings > General).
- Activar Secret scanning y Push protection (Settings > Code security).

### Vercel
- Proyecto de producción: Production solo desde `main`.
- Deployment Protection: Vercel Authentication en todos los Preview. Hoy cada push de rama genera una URL de Preview.
- Variables de entorno de Preview: nunca la base de producción. Usar un proyecto Supabase de staging o el build demo.
- La demo pública vive en un proyecto separado, sin integración Git, publicada solo desde un build verificado (`npm run build:demo`).

## Pendiente (requiere decisión del dueño)
- Restringir las herramientas de los 5 agentes originales a solo lectura (`tools: Read, Grep, Glob`). Hoy heredan todas las herramientas; los hooks y permisos los alcanzan igual, pero podrían editar archivos dentro del alcance permitido. No se cambiaron en este PR para mantenerlos tal como están.
- Un verificador de alcance del diff (`scripts/check-ui-scope.mjs`) que complemente al hook de rutas en el CI.
