#!/usr/bin/env node
// Hook PreToolUse de FieldLab para Edit, Write y NotebookEdit.
// Clasifica la ruta a editar:
//   deny  -> secretos, base de datos, internos de git y artefactos de build.
//   ask   -> configuración, CI, agentes y hooks, capa de datos, fórmulas científicas,
//            capas de aislamiento de la demo, pruebas científicas y registro de defectos.
//   allow -> el resto (componentes, vistas, estilos, pruebas E2E nuevas, documentación).
// Fail-closed: si la entrada no se puede leer, bloquea.
import fs from 'node:fs';
import path from 'node:path';

const DENY = [
  [/^\.env(\.(?!example$)[A-Za-z0-9_.-]+)?$/, 'archivos .env (secretos)'],
  [/(^|\/)\.env(\.(?!example$)[A-Za-z0-9_.-]+)?$/, 'archivos .env (secretos)'],
  [/^supabase\//, 'esquema y migraciones de Supabase'],
  [/^sql\//, 'SQL de la base'],
  [/^\.git\//, 'internos de git'],
  [/^node_modules\//, 'dependencias instaladas'],
  [/^(dist|dist-demo)\//, 'artefactos de build'],
];

const ASK = [
  [/^\.claude\//, 'agentes, permisos y hooks'],
  [/^\.github\//, 'CI de GitHub'],
  [/^(vercel\.json|vite\.config\.js|package\.json|package-lock\.json|tailwind\.config\.js|postcss\.config\.js|index\.html)$/, 'configuración de build y despliegue'],
  [/^playwright(\.[a-z]+)?\.config\.js$/, 'configuración de pruebas E2E'],
  [/^src\/lib\//, 'acceso a datos (Supabase)'],
  [/^src\/context\//, 'autenticación y equipo activo'],
  [/^src\/hooks\//, 'hooks de datos y de medición'],
  [/^src\/utils\/(?!cn\.js$)/, 'fórmulas científicas, umbrales y almacenamiento'],
  [/^src\/components\/(GoniometerCanvas|SprintVisionModule)\.jsx$/, 'componente de medición'],
  [/^src\/components\/vbt\/VBTModule\.jsx$/, 'componente de medición'],
  [/^src\/components\/evaluations\/HipShoulderGoniometer\.jsx$/, 'componente de medición'],
  [/^src\/data\//, 'datos de ejemplo'],
  [/^scripts\/(check-demo-isolation\.mjs|vite-plugin-demo\.js)$/, 'capas de aislamiento de la demo'],
  [/^demo\/(networkGuard|installGuard|demoSupabase)\.js$/, 'capas de aislamiento de la demo'],
  [/^tests\/unit\//, 'pruebas científicas y de caracterización'],
  [/^tests\/live\//, 'pruebas contra un entorno real'],
  [/^docs\/KNOWN_DEFECTS\.md$/, 'registro de defectos'],
];

// Resuelve symlinks del tramo de la ruta que ya existe (un symlink src/x -> ../supabase
// no debe esquivar la regla de supabase/). El resto de la ruta se agrega tal cual.
function realish(p) {
  let existing = p;
  const rest = [];
  while (!fs.existsSync(existing)) {
    const parent = path.dirname(existing);
    if (parent === existing) return p;
    rest.unshift(path.basename(existing));
    existing = parent;
  }
  try { return path.join(fs.realpathSync(existing), ...rest); } catch { return p; }
}

// Las reglas no distinguen mayúsculas: en macOS y Windows .ENV es .env.
function relative(filePath, projectDir) {
  const root = realish(path.resolve(projectDir));
  const abs = realish(path.resolve(projectDir, filePath));
  return path.relative(root, abs).split(path.sep).join('/');
}

export function classify(filePath, projectDir, { onlySecrets = false } = {}) {
  if (!filePath) return onlySecrets ? null : { deny: 'ruta vacía' };
  const rel = relative(filePath, projectDir);
  const outside = rel.startsWith('..') || path.isAbsolute(rel);
  const name = outside ? path.basename(filePath) : rel;
  for (const [re, why] of DENY) {
    if ((outside ? re === DENY[1][0] : true) && new RegExp(re.source, 'i').test(name)) return { deny: `${name}: ${why}` };
  }
  if (onlySecrets) return null;
  if (outside) return { ask: `${filePath} está fuera del proyecto` };
  for (const [re, why] of ASK) if (new RegExp(re.source, 'i').test(rel)) return { ask: `${rel}: ${why}` };
  return null;
}

export function decide(event, projectDir = process.env.CLAUDE_PROJECT_DIR || event.cwd || process.cwd()) {
  const input = event.tool_input || {};
  // Read y Grep solo se controlan por secretos; leer el resto del repositorio es libre.
  const onlySecrets = event.tool_name === 'Read' || event.tool_name === 'Grep';
  return classify(input.file_path || input.notebook_path || input.path || '', projectDir, { onlySecrets });
}

if (process.argv[1] && import.meta.url === new URL(`file://${fs.realpathSync(process.argv[1])}`).href) {
  let raw = '';
  try { raw = fs.readFileSync(0, 'utf8'); } catch { /* sin stdin */ }
  let event;
  try { event = JSON.parse(raw); } catch {
    process.stderr.write('BLOQUEADO por fieldlab-path-guard: entrada ilegible, se bloquea por seguridad.\n');
    process.exit(2);
  }
  const result = decide(event);
  if (result?.deny) {
    process.stderr.write(`BLOQUEADO por .claude/hooks/fieldlab-path-guard.mjs: ${result.deny}. No se edita sin autorización explícita del dueño.\n`);
    process.exit(2);
  }
  if (result?.ask) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: `fieldlab-path-guard: ${result.ask}` },
    }));
  }
  process.exit(0);
}
