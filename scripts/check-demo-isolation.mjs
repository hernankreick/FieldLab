#!/usr/bin/env node
// Verifica que un build demo no pueda alcanzar Supabase.
//
//   node scripts/check-demo-isolation.mjs [carpeta]   (por defecto dist-demo)
//   node scripts/check-demo-isolation.mjs --self-test
//
// Falla (exit 1) si el bundle contiene:
//   - hosts o rutas de Supabase (supabase.co/.in/.net, /rest/v1, /auth/v1, ...)
//   - el SDK real (GoTrueClient, PostgrestClient, supabase-js)
//   - algo con forma de JWT
//   - el valor de VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY del entorno actual
//     (se compara en memoria y nunca se imprime)
// y si falta la marca del build demo o la Content-Security-Policy restrictiva.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const FORBIDDEN = [
  { name: 'host de Supabase', re: /[a-z0-9-]+\.supabase\.(co|in|net|com)\b/i },
  { name: 'ruta REST de Supabase', re: /\/rest\/v1\b/ },
  { name: 'ruta Auth de Supabase', re: /\/auth\/v1\b/ },
  { name: 'ruta Realtime/Storage/Functions', re: /\/(realtime|storage|functions)\/v1\b/ },
  { name: 'SDK supabase-js', re: /GoTrueClient|PostgrestClient|SupabaseClient|supabase-js/ },
  { name: 'token con forma de JWT', re: /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}/ },
  { name: 'clave de Supabase (formato nuevo)', re: /\bsb_(publishable|secret)_[A-Za-z0-9_-]{8,}/ },
];

function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

export function checkDir(dir, env = process.env) {
  const problems = [];
  if (!fs.existsSync(dir)) return [`No existe la carpeta ${dir}`];
  const files = listFiles(dir).filter(f => /\.(js|mjs|css|html|json|map|txt|webmanifest)$/.test(f));
  const secrets = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']
    .map(name => ({ name, value: (env[name] || '').trim() }))
    .filter(s => s.value.length >= 8);
  let marker = false;

  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    const rel = path.relative(dir, file);
    if (text.includes('__FIELDLAB_DEMO_BUILD__')) marker = true;
    for (const { name, re } of FORBIDDEN) {
      if (re.test(text)) problems.push(`${rel}: contiene ${name}`);
    }
    for (const { name, value } of secrets) {
      if (text.includes(value)) problems.push(`${rel}: contiene el valor de ${name} del entorno (no se muestra)`);
    }
  }

  const htmlPath = path.join(dir, 'index.html');
  const html = fs.existsSync(htmlPath) ? fs.readFileSync(htmlPath, 'utf8') : '';
  const csp = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/);
  if (!csp) problems.push('index.html: falta la Content-Security-Policy del modo demo');
  else if (!/connect-src 'self'/.test(csp[1]) || /supabase/i.test(csp[1])) {
    problems.push('index.html: la CSP no restringe connect-src correctamente');
  }
  if (!marker) problems.push('No se encontró la marca __FIELDLAB_DEMO_BUILD__: no parece un build demo');
  return problems;
}

function selfTest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fieldlab-isolation-'));
  const okHtml = '<meta http-equiv="Content-Security-Policy" content="connect-src \'self\' blob:">';
  const write = (name, content) => fs.writeFileSync(path.join(tmp, name), content);
  const cases = [];
  try {
    write('index.html', okHtml);
    write('a.js', 'window.__FIELDLAB_DEMO_BUILD__=true;');
    cases.push(['bundle limpio', checkDir(tmp).length === 0]);

    write('b.js', 'fetch("https://abcdefgh.supabase.co/rest/v1/loads")');
    cases.push(['detecta host y ruta de Supabase', checkDir(tmp).length >= 2]);
    fs.rmSync(path.join(tmp, 'b.js'));

    write('c.js', 'const s = "valor-de-prueba-123456";');
    cases.push(['detecta valor del entorno', checkDir(tmp, { VITE_SUPABASE_ANON_KEY: 'valor-de-prueba-123456' }).length === 1]);
    fs.rmSync(path.join(tmp, 'c.js'));

    write('d.js', 'class GoTrueClient {}');
    cases.push(['detecta el SDK real', checkDir(tmp).length === 1]);
    fs.rmSync(path.join(tmp, 'd.js'));

    write('index.html', '<html></html>');
    cases.push(['exige la CSP', checkDir(tmp).some(p => p.includes('Content-Security-Policy'))]);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  cases.forEach(([name, ok]) => console.log(`${ok ? 'OK  ' : 'FAIL'} self-test: ${name}`));
  return cases.every(([, ok]) => ok);
}

const args = process.argv.slice(2);
if (args.includes('--self-test')) {
  process.exit(selfTest() ? 0 : 1);
} else {
  const dir = path.resolve(args[0] || 'dist-demo');
  const problems = checkDir(dir);
  if (problems.length) {
    console.error(`Aislamiento del build demo: FALLA (${problems.length})`);
    problems.forEach(p => console.error(`  - ${p}`));
    process.exit(1);
  }
  console.log(`Aislamiento del build demo: OK (${path.relative(process.cwd(), dir) || dir})`);
}
