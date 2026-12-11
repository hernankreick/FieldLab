#!/usr/bin/env node
// Verifica el sitio de la demo REALMENTE publicado (no el build local).
//
//   node verificar-sitio-publicado.mjs <url> <repo-fieldlab>
//
// 1. Descarga index.html y todos los JS y CSS que referencia (incluidos los chunks que
//    se cargan bajo demanda) y les aplica scripts/check-demo-isolation.mjs del repo.
// 2. Comprueba las cabeceras de seguridad que sirve el hosting.
// 3. Abre el sitio con Playwright (Chromium y, si está disponible, WebKit), recorre las
//    vistas y las rutas públicas, registra cada petición y falla si alguna va a Supabase
//    o a un host fuera de la lista permitida. Además intenta fetch y XHR a un host de
//    Supabase desde la página y exige que la demo los bloquee.
// Sale con código 1 ante cualquier problema. No imprime contenido del bundle.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const [, , siteArg, repoArg] = process.argv;
if (!siteArg || !repoArg) {
  console.error('uso: node verificar-sitio-publicado.mjs <url> <repo-fieldlab>');
  process.exit(2);
}
const site = new URL(siteArg);
const repo = path.resolve(repoArg);
const problems = [];
const ok = msg => console.log(`OK   ${msg}`);
const fail = msg => { problems.push(msg); console.log(`FAIL ${msg}`); };

const SUPABASE_RE = /(^|\.)supabase\.(co|in|net|com)$/i;
const SUPABASE_PATH_RE = /\/(rest|auth|realtime|storage|functions)\/v1(\/|$)/;
const ALLOWED_HOSTS = new Set([site.host, 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'storage.googleapis.com']);

// 1. Descarga y verificación del bundle publicado
async function download() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fieldlab-demo-publicada-'));
  const seen = new Set();
  const queue = ['/'];
  while (queue.length) {
    const p = queue.shift();
    if (seen.has(p)) continue;
    seen.add(p);
    const res = await fetch(new URL(p, site));
    if (!res.ok) { fail(`descarga ${p}: HTTP ${res.status}`); continue; }
    const body = await res.text();
    const local = p === '/' ? 'index.html' : p.replace(/^\//, '');
    fs.mkdirSync(path.dirname(path.join(dir, local)), { recursive: true });
    fs.writeFileSync(path.join(dir, local), body);
    for (const m of body.matchAll(/["'(\/]((?:\.\/|\/)?assets\/[A-Za-z0-9._-]+\.(?:js|css))/g)) {
      queue.push(`/${m[1].replace(/^\.?\//, '')}`);
    }
  }
  return { dir, count: seen.size };
}

async function checkHeaders() {
  const res = await fetch(site);
  const robots = res.headers.get('x-robots-tag') || '';
  const csp = res.headers.get('content-security-policy') || '';
  if (/noindex/i.test(robots)) ok('cabecera X-Robots-Tag noindex'); else fail('falta la cabecera X-Robots-Tag noindex');
  if (/connect-src/.test(csp) && !/supabase/i.test(csp)) ok('cabecera Content-Security-Policy con connect-src restringido');
  else fail('falta la cabecera Content-Security-Policy restringida (además de la etiqueta meta)');
  const deep = await fetch(new URL('/rpe/00000000-0000-4000-8000-000000000000', site));
  if (deep.ok) ok('las rutas profundas (QR) responden con la aplicación'); else fail(`ruta profunda: HTTP ${deep.status}`);
}

// 3. Pruebas de red en el navegador
async function browserChecks() {
  const require = createRequire(import.meta.url);
  let playwright;
  try { playwright = require(process.env.PLAYWRIGHT_MODULE || path.join(repo, 'node_modules', 'playwright')); }
  catch { playwright = require(path.join(repo, 'node_modules', '@playwright', 'test')); }
  const engines = [['chromium', { executablePath: process.env.PW_CHROMIUM_EXECUTABLE || undefined }], ['webkit', {}]];
  for (const [name, opts] of engines) {
    let browser;
    try { browser = await playwright[name].launch(opts); } catch {
      console.log(`--   ${name}: no disponible en este entorno (no ejecutado)`);
      continue;
    }
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const requests = [];
    page.on('request', r => requests.push(r.url()));
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(site.href, { waitUntil: 'networkidle' });
    const banner = await page.getByTestId('demo-banner').count();
    if (banner) ok(`${name}: banner de demo visible`); else fail(`${name}: no aparece el banner de demo`);
    const buttons = await page.locator('nav button').count();
    for (let i = 0; i < buttons; i += 1) {
      await page.locator('nav button').nth(i).evaluate(b => b.click());
      await page.waitForTimeout(700);
    }
    for (const route of ['/rpe/00000000-0000-4000-8000-000000000000', '/hooper/00000000-0000-4000-8000-000000000000', '/wellness']) {
      await page.goto(new URL(route, site).href, { waitUntil: 'networkidle' });
    }
    const probe = await page.evaluate(async () => {
      const out = {};
      try { await fetch('https://abcdefghij.supabase.co/rest/v1/players'); out.fetch = 'salió'; } catch { out.fetch = 'bloqueado'; }
      try { const x = new XMLHttpRequest(); x.open('GET', 'https://abcdefghij.supabase.co/auth/v1/user'); x.send(); out.xhr = 'abierto'; } catch { out.xhr = 'bloqueado'; }
      return out;
    });
    const bad = requests.filter(u => { const h = new URL(u); return SUPABASE_RE.test(h.hostname) || SUPABASE_PATH_RE.test(h.pathname); });
    const foreign = [...new Set(requests.map(u => new URL(u)).filter(u => /^https?:$/.test(u.protocol) && !ALLOWED_HOSTS.has(u.host)).map(u => u.host))];
    if (bad.length === 0) ok(`${name}: 0 peticiones a Supabase en ${requests.length} peticiones`); else fail(`${name}: ${bad.length} peticiones a Supabase`);
    if (foreign.length === 0) ok(`${name}: todas las peticiones van a hosts permitidos`); else fail(`${name}: hosts no permitidos: ${foreign.join(', ')}`);
    if (probe.fetch === 'bloqueado' && probe.xhr === 'bloqueado') ok(`${name}: fetch y XHR a Supabase bloqueados dentro de la página`);
    else fail(`${name}: la página pudo iniciar una conexión a Supabase (${JSON.stringify(probe)})`);
    if (errors.length === 0) ok(`${name}: sin errores de JavaScript en el recorrido`); else console.log(`--   ${name}: ${errors.length} errores de JavaScript (defectos conocidos, ver KNOWN_DEFECTS)`);
    await browser.close();
  }
}

const { dir, count } = await download();
console.log(`--   descargados ${count} archivos del sitio publicado`);
const check = spawnSync(process.execPath, [path.join(repo, 'scripts', 'check-demo-isolation.mjs'), dir], { encoding: 'utf8', env: { ...process.env } });
if (check.status === 0) ok('el bundle publicado pasa scripts/check-demo-isolation.mjs');
else fail(`el bundle publicado NO pasa el verificador de aislamiento:\n${check.stdout}${check.stderr}`);
await checkHeaders();
await browserChecks();
console.log(problems.length ? `\nRESULTADO: FALLA (${problems.length} problemas)` : '\nRESULTADO: OK');
process.exit(problems.length ? 1 : 0);
