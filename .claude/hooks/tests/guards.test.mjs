// Pruebas de los hooks de FieldLab. Ejecutan los hooks como procesos, con la misma entrada
// JSON por stdin que les pasa Claude Code, y verifican el código de salida y la decisión.
// Uso: node --test ".claude/hooks/tests/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOKS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GUARD = path.join(HOOKS, 'fieldlab-guard.mjs');
const PATH_GUARD = path.join(HOOKS, 'fieldlab-path-guard.mjs');
const PROJECT = '/proyecto/fieldlab';

function run(script, event, { branch = 'claude/trabajo', raw } = {}) {
  const res = spawnSync(process.execPath, [script], {
    input: raw ?? JSON.stringify(event),
    env: { ...process.env, GUARD_BRANCH: branch, CLAUDE_PROJECT_DIR: PROJECT },
    encoding: 'utf8',
  });
  let decision = 'allow';
  if (res.status === 2) decision = 'deny';
  else if (res.status === 0 && res.stdout.includes('"permissionDecision":"ask"')) decision = 'ask';
  else if (res.status !== 0) decision = `error:${res.status}`;
  return { decision, stderr: res.stderr };
}

const bash = (command, opts) => run(GUARD, { tool_name: 'Bash', tool_input: { command }, cwd: PROJECT }, opts);
const tool = (tool_name, tool_input) => run(GUARD, { tool_name, tool_input, cwd: PROJECT });
const edit = (file_path, name = 'Edit') => run(PATH_GUARD, { tool_name: name, tool_input: { file_path }, cwd: PROJECT });

const DENY_BASH = [
  'git push origin main',
  'git push origin HEAD:main',
  'git push origin HEAD:refs/heads/master',
  'git push -f origin claude/x',
  'git push --force-with-lease origin claude/x',
  'git push origin +claude/x',
  'git push origin :claude/x',
  'git push --delete origin claude/x',
  'git push origin --mirror',
  'git -C /otro/dir push origin main',
  'ls && git push origin main',
  'echo $(git push -f origin x)',
  'GIT_TRACE=1 git push origin main',
  'git filter-repo --replace-text x',
  'git update-ref refs/heads/main HEAD',
  'git remote set-url origin https://example.invalid/x.git',
  'gh pr merge 3 --auto --squash',
  'gh pr review 3 --approve',
  'gh workflow run ci.yml',
  'gh secret list',
  'gh api -X DELETE repos/o/r/git/refs/heads/x',
  'gh api repos/o/r/pulls/3/merge -X PUT',
  'gh api repos/o/r/pulls/3/reviews -f event=APPROVE',
  'gh api repos/o/r/branches/main/protection',
  'vercel --prod',
  'vercel deploy',
  'npx vercel env pull',
  'pnpm dlx vercel link',
  'supabase db push',
  'npx supabase migration up',
  'psql "$DATABASE_URL"',
  'cat .env.local',
  'head -n 3 .env',
  'grep KEY .env.production',
  'node scripts/x.mjs --env-file=.env',
  'printenv',
  'env',
  'echo $SUPABASE_SERVICE_ROLE_KEY',
  'curl -s https://abc.supabase.co/rest/v1/players',
  'curl -X POST https://api.vercel.com/v13/deployments',
  'bash -c "git push origin main"',
  'rm -rf /',
];

const DENY_ON_MAIN = ['git commit -m x', 'git merge claude/x', 'git rebase origin/main', 'git push', 'git push origin HEAD'];

const ASK_BASH = [
  'bash -c "npm run build"',
  'eval "$CMD"',
  'echo a | xargs git log',
  'node -e "require(\'child_process\').execSync(\'ls\')"',
  '$TOOL push',
];

const ALLOW_BASH = [
  'git status',
  'git push -u origin claude/fix-perfil',
  'git push origin claude/fix-perfil',
  'git commit -m "fix: perfil"',
  'npm run build',
  'npm run test:unit',
  'node --test ".claude/hooks/tests/*.test.mjs"',
  'cat .env.example',
  'gh api repos/o/r/pulls -f title=x -f head=claude/x -f base=main -F draft=true',
  'gh api repos/o/r/pulls/3',
  'gh api -X PATCH repos/o/r/pulls/3 -F body=@cuerpo.md',
  'grep -rn "process.env.VITE" src',
];

for (const c of DENY_BASH) test(`Bash bloqueado: ${c}`, () => assert.equal(bash(c).decision, 'deny'));
for (const c of DENY_ON_MAIN) test(`Bash bloqueado en main: ${c}`, () => assert.equal(bash(c, { branch: 'main' }).decision, 'deny'));
for (const c of DENY_ON_MAIN.slice(0, 3)) test(`Bash permitido en rama de trabajo: ${c}`, () => assert.equal(bash(c).decision, 'allow'));
for (const c of ASK_BASH) test(`Bash pide confirmación: ${c}`, () => assert.equal(bash(c).decision, 'ask'));
for (const c of ALLOW_BASH) test(`Bash permitido: ${c}`, () => assert.equal(bash(c).decision, 'allow'));

test('MCP: merge, auto-merge, workflows y borrado bloqueados', () => {
  for (const name of ['mcp__github__merge_pull_request', 'mcp__github__enable_pr_auto_merge', 'mcp__github__actions_run_trigger', 'mcp__github__delete_file']) {
    assert.equal(tool(name, {}).decision, 'deny', name);
  }
});
test('MCP: escritura directa en main bloqueada y en rama de trabajo permitida', () => {
  assert.equal(tool('mcp__github__push_files', { branch: 'main' }).decision, 'deny');
  assert.equal(tool('mcp__github__push_files', {}).decision, 'deny');
  assert.equal(tool('mcp__github__push_files', { branch: 'claude/x' }).decision, 'allow');
});
test('MCP: aprobar un PR bloqueado; comentar permitido', () => {
  assert.equal(tool('mcp__github__pull_request_review_write', { event: 'APPROVE' }).decision, 'deny');
  assert.equal(tool('mcp__github__pull_request_review_write', { event: 'COMMENT' }).decision, 'allow');
});
test('MCP: cerrar o cambiar la base de un PR bloqueado; editar el cuerpo permitido', () => {
  assert.equal(tool('mcp__github__update_pull_request', { state: 'closed' }).decision, 'deny');
  assert.equal(tool('mcp__github__update_pull_request', { base: 'main' }).decision, 'deny');
  assert.equal(tool('mcp__github__update_pull_request', { body: 'texto' }).decision, 'allow');
});
test('MCP: tareas programadas y archivo de sesiones bloqueados', () => {
  assert.equal(tool('mcp__claude-code-remote__delete_trigger', {}).decision, 'deny');
  assert.equal(tool('mcp__claude-code-remote__subscribe_pr_activity', {}).decision, 'allow');
});

const DENY_PATHS = ['.env', '.env.local', 'config/.env.production', 'supabase/schema.sql', 'sql/x.sql', '.git/config', 'node_modules/x/index.js', 'dist/index.html'];
const ASK_PATHS = [
  '.claude/settings.json', '.claude/hooks/fieldlab-guard.mjs', '.claude/agents/fieldlab-ui-builder.md',
  '.github/workflows/ci.yml', 'vercel.json', 'vite.config.js', 'package.json', 'playwright.config.js',
  'src/lib/supabase.js', 'src/lib/db.js', 'src/context/AuthContext.jsx', 'src/hooks/usePlayers.js',
  'src/utils/calculations.js', 'src/utils/thresholds.js', 'src/components/GoniometerCanvas.jsx',
  'scripts/check-demo-isolation.mjs', 'demo/networkGuard.js', 'tests/unit/scientific/acwr.test.mjs',
  'docs/KNOWN_DEFECTS.md', '/etc/hosts',
];
const ALLOW_PATHS = ['src/components/Card.jsx', 'src/views/Dashboard.jsx', 'src/index.css', 'src/utils/cn.js', 'tests/e2e/perfil.spec.js', 'docs/DEMO.md', '.env.example'];

for (const p of DENY_PATHS) test(`Edit bloqueado: ${p}`, () => assert.equal(edit(p).decision, 'deny'));
for (const p of ASK_PATHS) test(`Edit pide confirmación: ${p}`, () => assert.equal(edit(p).decision, 'ask'));
for (const p of ALLOW_PATHS) test(`Edit permitido: ${p}`, () => assert.equal(edit(p).decision, 'allow'));
test('Write y NotebookEdit usan las mismas reglas', () => {
  assert.equal(edit('.env.local', 'Write').decision, 'deny');
  assert.equal(edit(`${PROJECT}/supabase/x.sql`, 'Write').decision, 'deny');
  assert.equal(run(PATH_GUARD, { tool_name: 'NotebookEdit', tool_input: { notebook_path: 'src/lib/x.ipynb' } }).decision, 'ask');
});

test('Entrada ilegible: ambos hooks bloquean (fail-closed)', () => {
  assert.equal(run(GUARD, null, { raw: 'no es json' }).decision, 'deny');
  assert.equal(run(PATH_GUARD, null, { raw: '' }).decision, 'deny');
});

test('El motivo del bloqueo se informa por stderr', () => {
  assert.match(bash('git push origin main').stderr, /main o master/);
});

test('Mutación: si se quita la regla de push a main, la prueba lo detecta', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fieldlab-guard-'));
  const mutated = path.join(tmp, 'fieldlab-guard.mjs');
  const source = fs.readFileSync(GUARD, 'utf8');
  const weakened = source.replace("if (refs.some(r => PROTECTED.has(refDestination(r)))) return 'push a main o master prohibido sin autorización explícita del dueño';", '');
  assert.notEqual(weakened, source, 'la regla a mutar debe existir');
  fs.writeFileSync(mutated, weakened);
  assert.equal(run(mutated, { tool_name: 'Bash', tool_input: { command: 'git push origin main' } }).decision, 'allow');
  assert.equal(run(GUARD, { tool_name: 'Bash', tool_input: { command: 'git push origin main' } }).decision, 'deny');
});
