// Utilidades compartidas por la suite E2E (build demo, datos ficticios).
import fs from 'node:fs';
import { buildSeed } from '../../demo/seed.js';

export const SEED = buildSeed().tables;
export const TEAM = Object.fromEntries(SEED.teams.map(t => [t.name, t]));
export const PRIMERA = TEAM['Primera (demo)'];
export const FEMENINO = TEAM['Femenino (demo, sin jugadores)'];

// Nombres del plantel ficticio que la app usa como fallback (DEF-04).
export const MOCK_NAMES = [...fs.readFileSync(new URL('../../src/data/players.js', import.meta.url), 'utf8')
  .matchAll(/name:\s*'([^']+)'/g)].map(m => m[1]);

export const NAV_LABELS = ['Dashboard', 'Carga', 'Sesión', 'Bosco', 'Sprint', 'COD', 'Eval.', 'Wellness', 'VBT', 'Gonióm.'];
export const WIDTHS = [320, 375, 390, 414, 430];

export const SUPABASE_RE = /supabase\.(co|in|net|com)/i;
export const SUPABASE_PATH_RE = /\/(rest|auth|realtime|storage|functions)\/v1\b/;
export const ALLOWED_HOSTS = ['127.0.0.1:4174', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net', 'storage.googleapis.com'];

export async function readDb(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem('fieldlab_demo_db_v1') || '{"tables":{}}').tables);
}

export function todayUtc() {
  return new Date().toISOString().split('T')[0];
}

// Abre la app limpia (datos de la demo restablecidos) y espera el Dashboard.
export async function openApp(page, query = '') {
  await page.goto(`/${query}`);
  await page.evaluate(() => {
    Object.keys(localStorage).filter(k => k.startsWith('fieldlab_')).forEach(k => localStorage.removeItem(k));
    sessionStorage.clear();
  });
  await page.goto(`/${query}`);
  await page.getByTestId('demo-banner').waitFor();
  await page.locator('nav button').first().waitFor();
}

export async function goTo(page, label) {
  const idx = NAV_LABELS.indexOf(label);
  const btn = page.locator('nav button').nth(idx);
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
}

export function collectErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  return errors;
}
