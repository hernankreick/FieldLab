#!/usr/bin/env node
// Hook PreToolUse de FieldLab para Bash y herramientas MCP.
// Es una barrera técnica local: bloquea con exit 2 (motivo por stderr) las operaciones que
// requieren autorización explícita del dueño, y pide confirmación ("ask") cuando el comando
// no se puede analizar con seguridad.
//
// Entrada: JSON por stdin { tool_name, tool_input, cwd }.
// Salida: exit 0 sin objeción; exit 2 bloqueado; o JSON con permissionDecision "ask".
// Fail-closed: si la entrada no se puede leer, bloquea.
//
// Limitación conocida: es un análisis textual. No ve comandos armados dentro de scripts ni
// binarios con API propia. La barrera definitiva es del servidor (protección de rama en
// GitHub y Deployment Protection en Vercel), documentada en docs/AGENTES.md.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const PROTECTED = new Set(['main', 'master']);
const WRAPPERS = new Set(['env', 'command', 'sudo', 'nohup', 'time', 'builtin', 'exec']);
const ENV_FILE_RE = /(^|[\/=])\.env(\.[A-Za-z0-9_.-]+)?$/;

export function tokenize(cmd) {
  const out = [];
  const re = /"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(cmd))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

// Divide una línea en comandos simples y extrae $(...), `...` y <(...).
export function splitCommands(cmd) {
  const parts = [];
  for (const m of cmd.matchAll(/\$\(([^()]*)\)|`([^`]*)`|<\(([^()]*)\)/g)) {
    parts.push(...splitCommands(m[1] ?? m[2] ?? m[3]));
  }
  for (const seg of cmd.split(/&&|\|\||[;|&\n]/)) if (seg.trim()) parts.push(seg.trim());
  return parts;
}

function isEnvFile(token) {
  return ENV_FILE_RE.test(token) && !/\.env\.example$/.test(token);
}

// Quita asignaciones VAR=x, wrappers y lanzadores de paquetes (npx, pnpm dlx, yarn dlx, bunx).
function stripPrefixes(t) {
  const tokens = [...t];
  for (;;) {
    if (!tokens.length) break;
    const head = tokens[0];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(head)) { tokens.shift(); continue; }
    const base = head.split('/').pop();
    if (WRAPPERS.has(base)) { tokens.shift(); while (tokens[0]?.startsWith('-')) tokens.shift(); continue; }
    if (base === 'timeout' || base === 'nice') { tokens.shift(); while (tokens[0] && (tokens[0].startsWith('-') || /^\d/.test(tokens[0]))) tokens.shift(); continue; }
    if (base === 'npx' || base === 'bunx') { tokens.shift(); while (tokens[0]?.startsWith('-')) tokens.shift(); continue; }
    if ((base === 'pnpm' || base === 'yarn') && (tokens[1] === 'dlx' || tokens[1] === 'exec')) { tokens.splice(0, 2); continue; }
    break;
  }
  return tokens;
}

function gitSubcommand(t) {
  // Salta opciones globales de git (-C dir, -c k=v, --git-dir=..., --work-tree ...).
  for (let i = 1; i < t.length; i += 1) {
    const a = t[i];
    if (a === '-C' || a === '-c' || a === '--git-dir' || a === '--work-tree' || a === '--namespace') { i += 1; continue; }
    if (a.startsWith('-')) continue;
    return { sc: a, args: t.slice(i + 1) };
  }
  return { sc: null, args: [] };
}

function refDestination(ref) {
  const r = ref.replace(/^\+/, '');
  const dst = r.includes(':') ? r.slice(r.lastIndexOf(':') + 1) : r;
  return dst.replace(/^refs\/heads\//, '');
}

function checkGit(t, branch) {
  const { sc, args } = gitSubcommand(t);
  if (!sc) return null;
  if (sc === 'push') {
    const flags = args.filter(a => a.startsWith('-'));
    const pos = args.filter(a => !a.startsWith('-'));
    if (flags.some(f => /^(-f|--force.*|--mirror|--all|--delete|-d|--prune|--tags)$/.test(f) || /^-[a-zA-Z]*[fd][a-zA-Z]*$/.test(f) && !/^-u$/.test(f))) {
      return 'git push con force, delete, mirror, all, prune o tags está prohibido';
    }
    const refs = pos.slice(1);
    if (refs.some(r => r.startsWith('+'))) return 'git push con refspec forzado (+) está prohibido';
    if (refs.some(r => r.startsWith(':'))) return 'borrar ramas remotas (refspec ":rama") está prohibido';
    if (refs.some(r => PROTECTED.has(refDestination(r)))) return 'push a main o master prohibido sin autorización explícita del dueño';
    if (refs.length === 0 && PROTECTED.has(branch)) return 'push sin rama explícita estando en main o master prohibido';
    if (refs.some(r => r === 'HEAD' || r === '@') && PROTECTED.has(branch)) return 'push de HEAD estando en main o master prohibido';
  }
  if (['commit', 'merge', 'rebase', 'cherry-pick', 'revert', 'reset', 'am', 'pull'].includes(sc) && PROTECTED.has(branch)) {
    return `git ${sc} sobre ${branch} prohibido: trabajá en una rama de trabajo`;
  }
  if (['filter-branch', 'filter-repo', 'update-ref', 'replace'].includes(sc)) return `git ${sc} prohibido: reescribe historial o referencias`;
  if (sc === 'remote' && ['add', 'set-url', 'remove', 'rm', 'rename'].includes(args[0])) return 'cambiar remotos prohibido';
  if (sc === 'branch' && args.some(a => /^(-D|-d|--delete|-f|--force|-M|-m)$/.test(a)) && args.some(a => PROTECTED.has(a))) return 'modificar la rama main o master prohibido';
  if (sc === 'config' && args.some(a => /^(alias\.|core\.hooksPath|remote\.)/.test(a))) return 'cambiar alias, hooks o remotos de git prohibido';
  return null;
}

function checkGh(t, sub) {
  const [, group, action] = t;
  if (group === 'pr' && action === 'merge') return 'gh pr merge prohibido: el merge lo autoriza el dueño';
  if (group === 'pr' && action === 'review') return 'gh pr review prohibido: ningún agente aprueba PRs';
  if (group === 'workflow' && action === 'run') return 'disparar workflows a mano prohibido';
  if (['secret', 'variable', 'release', 'ruleset'].includes(group)) return `gh ${group} prohibido`;
  if (group === 'repo' && ['edit', 'delete', 'rename', 'archive', 'create', 'fork'].includes(action)) return `gh repo ${action} prohibido`;
  if (group === 'api') {
    const method = (() => {
      const i = t.findIndex(a => a === '-X' || a === '--method');
      if (i >= 0) return (t[i + 1] || '').toUpperCase();
      const inline = t.find(a => /^(-X|--method=)/.test(a) && a.length > 2);
      return inline ? inline.replace(/^(-X|--method=)/, '').toUpperCase() : '';
    })();
    if (method === 'DELETE') return 'gh api con DELETE prohibido';
    if (/\/merge\b|auto_merge|\/git\/refs|dispatches|deployments|\/protection|rulesets|\/collaborators|\/hooks\b|\/keys\b|actions\/secrets|actions\/variables|\/environments/i.test(sub)) {
      return 'gh api sobre merge, refs, despliegues, protección, secretos o permisos prohibido';
    }
    if (/\/reviews\b/i.test(sub) && /APPROVE/i.test(sub)) return 'aprobar PRs está prohibido';
    if (/graphql/i.test(sub) && /merge|approve|enablePullRequestAutoMerge|deleteRef|updateRef/i.test(sub)) return 'gh api graphql de merge, aprobación o refs prohibido';
  }
  return null;
}

function analyzeSimple(sub, ctx) {
  const raw = tokenize(sub);
  const rawBin = (raw[0] || '').split('/').pop();
  if ((rawBin === 'env' || rawBin === 'printenv') && raw.every((a, i) => i === 0 || a.startsWith('-'))) {
    return { deny: 'volcar variables de entorno prohibido (secretos)' };
  }
  const t = stripPrefixes(raw);
  if (!t.length) return null;
  const bin = t[0].split('/').pop();

  if (t.some(isEnvFile) || /<\s*\S*\.env(\.[A-Za-z0-9_.-]+)?(\s|$)/.test(sub) && !/\.env\.example/.test(sub)) {
    return { deny: 'acceso a archivos .env prohibido (secretos)' };
  }
  if (/service[_-]?role/i.test(sub)) return { deny: 'uso de la clave service_role prohibido' };
  if ((bin === 'printenv' && t.length === 1) || (bin === 'env' && t.length === 1) || (bin === 'set' && t.length === 1) || (bin === 'export' && t[1] === '-p')) {
    return { deny: 'volcar variables de entorno prohibido (secretos)' };
  }

  if (bin === 'git') { const r = checkGit(t, ctx.branch); if (r) return { deny: r }; }
  if (bin === 'gh') { const r = checkGh(t, sub); if (r) return { deny: r }; }
  if (bin === 'vercel' || bin === 'vc') return { deny: 'vercel prohibido: los Preview salen del push del PR y Production la autoriza el dueño' };
  if (['supabase', 'psql', 'pg_dump', 'pg_restore', 'pgcli'].includes(bin)) return { deny: `${bin} prohibido: sin acceso a Supabase ni a datos reales` };
  if (['curl', 'wget', 'http', 'https', 'nc'].includes(bin)) {
    if (/supabase\.(co|in|net|com)|api\.vercel\.com|vercel\.com\/api|api\.github\.com\S*\/(merge|git\/refs|reviews|dispatches)/i.test(sub)) {
      return { deny: 'llamadas de red a Supabase, a la API de Vercel o a merge/refs de GitHub prohibidas' };
    }
  }
  if (/^rm$/.test(bin) && t.some(a => /^-[a-zA-Z]*r/.test(a)) && t.some(a => /^(\/|~|\.|\.\.|\/\*|~\/?\*?)$/.test(a))) {
    return { deny: 'rm -r sobre la raíz, el home o el directorio actual prohibido' };
  }

  // Comandos que esconden otro comando: se analiza el interior y, si no hay bloqueo,
  // se pide confirmación porque el análisis textual no es confiable.
  if (['bash', 'sh', 'zsh', 'dash'].includes(bin) && t.includes('-c')) {
    const inner = t[t.indexOf('-c') + 1] || '';
    const r = checkBash(inner, ctx);
    if (r?.deny) return r;
    return { ask: `${bin} -c oculta el comando real; confirmá antes de ejecutarlo` };
  }
  if (bin === 'eval' || bin === 'source' || bin === '.') return { ask: `${bin} ejecuta código que el guard no puede analizar` };
  if (bin === 'xargs' && t.some(a => /^(git|gh|vercel|vc|supabase|psql|sh|bash)$/.test(a.split('/').pop()))) {
    return { ask: 'xargs lanza un comando sensible con argumentos que el guard no ve' };
  }
  if (/^(node|python3?|ruby|perl|deno|bun)$/.test(bin) && t.some(a => /^-(e|c|-eval|p)$/.test(a)) && /child_process|subprocess|execSync|spawn|system\(|os\.system|`/.test(sub)) {
    return { ask: 'código en línea que lanza procesos; el guard no puede analizarlo' };
  }
  if (t[0].startsWith('$')) return { ask: 'el comando sale de una variable; el guard no puede analizarlo' };
  return null;
}

export function checkBash(command, ctx = {}) {
  let ask = null;
  for (const sub of splitCommands(String(command))) {
    const r = analyzeSimple(sub, ctx);
    if (r?.deny) return r;
    if (r?.ask && !ask) ask = r;
  }
  return ask;
}

const DENY_TOOLS = {
  mcp__github__merge_pull_request: 'merge prohibido: lo autoriza el dueño',
  mcp__github__enable_pr_auto_merge: 'auto-merge prohibido',
  mcp__github__actions_run_trigger: 'disparar workflows a mano prohibido',
  mcp__github__create_repository: 'crear repositorios prohibido',
  mcp__github__fork_repository: 'forkear repositorios prohibido',
  mcp__github__delete_file: 'borrar archivos por API prohibido',
  'mcp__claude-code-remote__create_trigger': 'crear tareas programadas prohibido para agentes',
  'mcp__claude-code-remote__update_trigger': 'modificar tareas programadas prohibido para agentes',
  'mcp__claude-code-remote__delete_trigger': 'borrar tareas programadas prohibido para agentes',
  'mcp__claude-code-remote__fire_trigger': 'disparar tareas programadas prohibido para agentes',
  'mcp__claude-code-remote__archive_session': 'archivar sesiones prohibido para agentes',
};

export function checkTool(name, input = {}, ctx = {}) {
  if (name === 'Bash') return checkBash(String(input.command || ''), ctx);
  if (DENY_TOOLS[name]) return { deny: DENY_TOOLS[name] };
  if (name === 'mcp__github__push_files' || name === 'mcp__github__create_or_update_file') {
    const b = String(input.branch || '').replace(/^refs\/heads\//, '');
    if (!b || PROTECTED.has(b)) return { deny: 'escritura directa en main o master por API prohibida' };
  }
  if (/^mcp__github__(pull_request_review_write|create_pull_request_review|submit_pending_pull_request_review)$/.test(name) && /approve/i.test(JSON.stringify(input))) {
    return { deny: 'aprobar PRs está prohibido: ningún agente valida sus propios cambios' };
  }
  if (name === 'mcp__github__update_pull_request' && (input.state === 'closed' || input.base)) {
    return { deny: 'cerrar un PR o cambiar su rama base requiere autorización del dueño' };
  }
  return null;
}

function currentBranch(cwd) {
  if (process.env.GUARD_BRANCH !== undefined) return process.env.GUARD_BRANCH;
  try {
    return execFileSync('git', ['branch', '--show-current'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

export function decide(event) {
  return checkTool(event.tool_name || '', event.tool_input || {}, { branch: currentBranch(event.cwd || process.cwd()) });
}

if (process.argv[1] && import.meta.url === new URL(`file://${fs.realpathSync(process.argv[1])}`).href) {
  let raw = '';
  try { raw = fs.readFileSync(0, 'utf8'); } catch { /* sin stdin */ }
  let event;
  try { event = JSON.parse(raw); } catch {
    process.stderr.write('BLOQUEADO por fieldlab-guard: entrada ilegible, se bloquea por seguridad.\n');
    process.exit(2);
  }
  const result = decide(event);
  if (result?.deny) {
    process.stderr.write(`BLOQUEADO por .claude/hooks/fieldlab-guard.mjs: ${result.deny}. Requiere autorización explícita del dueño: detenete e informá, no busques un rodeo.\n`);
    process.exit(2);
  }
  if (result?.ask) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: `fieldlab-guard: ${result.ask}` },
    }));
  }
  process.exit(0);
}
