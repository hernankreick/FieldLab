import { test, expect } from '@playwright/test';
import { openApp, collectErrors, MOCK_NAMES, PRIMERA, FEMENINO, SEED, WIDTHS } from './helpers.js';

// Perfil del deportista: DEF-24 (caída por datos de ejemplo) y DEF-19 (.catch sobre el
// query builder). Estas pruebas eran fallos esperados en el PR de infraestructura y
// ahora deben pasar.

const primera = SEED.players.filter(p => p.team_id === PRIMERA.id).sort((a, b) => a.name.localeCompare(b.name));
const player = primera[0];
const other = primera[1];
const TABS = ['Wellness', 'Carga', 'Evaluaciones', 'Movilidad'];

async function clickPlayer(page, p) {
  // Con red lenta el plantel del Dashboard tarda varios segundos.
  await expect(page.locator('main').getByText(p.name).first()).toBeVisible({ timeout: 20000 });
  const row = page.locator('main button', { hasText: p.name }).last();
  // El banner de la demo y la barra inferior son fijos: se centra la fila antes del toque.
  await row.evaluate(el => el.scrollIntoView({ block: 'center' }));
  // Lo que se mida desde acá corresponde al perfil (el Dashboard tiene su propio defecto, DEF-04).
  await page.evaluate(() => window.__mockSeen.clear());
  await row.click();
}

async function openProfile(page, p = player, query = '') {
  await openApp(page, query);
  await clickPlayer(page, p);
}

// Observa el DOM durante toda la prueba (sin muestreos con esperas fijas): registra cada
// nombre de ejemplo que llegue a mostrarse y cada encabezado h1 de main.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(names => {
    window.__mockSeen = new Set();
    window.__h1Seen = new Set();
    const scan = () => {
      const text = document.body ? document.body.textContent : '';
      names.forEach(n => { if (text.includes(n)) window.__mockSeen.add(n); });
      document.querySelectorAll('main h1').forEach(h => window.__h1Seen.add(h.textContent.trim()));
    };
    new MutationObserver(scan).observe(document, { childList: true, subtree: true, characterData: true });
  }, MOCK_NAMES);
});

async function mockNamesSeen(page) {
  return page.evaluate(() => [...window.__mockSeen]);
}

async function openAllTabs(page) {
  for (const tab of TABS) {
    const btn = page.locator('main').getByRole('button', { name: tab, exact: true });
    await btn.click();
    await expect(btn).toHaveClass(/bg-accent/);
  }
}

function setDemoKeys(page, entries) {
  return page.evaluate(e => { Object.entries(e).forEach(([k, v]) => sessionStorage.setItem(k, v)); }, entries);
}

test('DEF-24: el perfil de un jugador real se abre, recorre sus pestañas y no rompe la app', async ({ page }) => {
  const errors = collectErrors(page);
  await openProfile(page);
  await expect(page.locator('main h1').first()).toHaveText(player.name);
  await expect(page.getByTestId('profile-acwr')).toContainText(/ACWR \d+\.\d{2}/);
  await openAllTabs(page);
  await expect(page.getByText(/Error de renderizado/)).toHaveCount(0);
  await expect(page.locator('main h1').first()).toHaveText(player.name);
  expect(errors).toEqual([]);
});

test('DEF-24: el perfil nunca muestra la identidad de un jugador de ejemplo', async ({ page }) => {
  await openProfile(page);
  expect(await mockNamesSeen(page)).toEqual([]);
});

test('DEF-24: mientras el plantel carga se muestra un estado de carga, no un jugador de ejemplo', async ({ page }) => {
  await openApp(page, '?escenario=lento');
  await clickPlayer(page, player);
  await expect(page.getByTestId('profile-loading')).toBeVisible();
  expect(await mockNamesSeen(page)).toEqual([]);
  await expect(page.locator('main h1').first()).toHaveText(player.name, { timeout: 15000 });
});

test('DEF-24: con error de lectura el perfil muestra el error, sin jugador de ejemplo ni caída', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await expect(page.locator('main').getByText(player.name).first()).toBeVisible();
  await setDemoKeys(page, { fieldlab_demo_scenario: 'error-lectura' });
  await clickPlayer(page, player);
  await expect(page.getByTestId('profile-error')).toBeVisible();
  expect(await mockNamesSeen(page)).toEqual([]);
  await expect(page.getByText(/Error de renderizado/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('DEF-19: si fallan wellness y cargas se informa el error y no se muestran como vacíos', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await expect(page.locator('main').getByText(player.name).first()).toBeVisible();
  await setDemoKeys(page, { fieldlab_demo_fail_tables: 'loads,wellness' });
  await clickPlayer(page, player);
  await expect(page.locator('main h1').first()).toHaveText(player.name);
  await expect(page.getByTestId('profile-acwr')).toContainText('no se pudieron cargar las cargas');
  await expect(page.locator('main').getByText('No se pudo cargar el wellness')).toBeVisible();
  await expect(page.locator('main').getByText('Sin reporte hoy')).toHaveCount(0);
  await page.locator('main').getByRole('button', { name: 'Carga', exact: true }).click();
  await expect(page.locator('main').getByText('No se pudieron cargar las cargas', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('DEF-19: si fallan las evaluaciones se informa el error en su pestaña', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await expect(page.locator('main').getByText(player.name).first()).toBeVisible();
  await setDemoKeys(page, { fieldlab_demo_fail_tables: 'evaluations' });
  await clickPlayer(page, player);
  await page.locator('main').getByRole('button', { name: 'Evaluaciones', exact: true }).click();
  await expect(page.locator('main').getByText('No se pudieron cargar las evaluaciones')).toBeVisible();
  expect(errors).toEqual([]);
});

test('DEF-19: el perfil carga wellness y cargas sin errores de JavaScript', async ({ page }) => {
  const errors = collectErrors(page);
  await openProfile(page);
  await expect(page.getByTestId('profile-acwr')).toContainText(/ACWR \d+\.\d{2}/);
  expect(errors).toEqual([]);
});

test('DEF-24: un jugador sin registros muestra estados vacíos, sin valores de referencia', async ({ page }) => {
  const errors = collectErrors(page);
  const empty = { id: '0d3e0000-0000-4000-8000-00000000e024', team_id: PRIMERA.id, name: 'Aaron Sinregistros', position: 'Lateral', sport: 'football', category: 'senior', sex: 'male', tag: null, created_at: new Date().toISOString() };
  await openApp(page);
  await page.evaluate(row => {
    const db = JSON.parse(localStorage.getItem('fieldlab_demo_db_v1'));
    db.tables.players.push(row);
    localStorage.setItem('fieldlab_demo_db_v1', JSON.stringify(db));
  }, empty);
  await page.reload();
  await page.getByTestId('demo-banner').waitFor();
  await clickPlayer(page, empty);
  await expect(page.locator('main h1').first()).toHaveText(empty.name);
  await expect(page.getByTestId('profile-acwr')).toContainText('no hay sesiones registradas');
  await expect(page.locator('main').getByText('Sin reporte hoy')).toBeVisible();
  // Sin datos no se muestra un estado de riesgo ("Apto") inventado.
  await expect(page.locator('main').getByText('Apto', { exact: true })).toHaveCount(0);
  await page.locator('main').getByRole('button', { name: 'Evaluaciones', exact: true }).click();
  await expect(page.locator('main').getByText('Sin registros · usá Análisis de Salto para registrar datos reales')).toBeVisible();
  await expect(page.locator('main').getByText(/valores de referencia/i)).toHaveCount(0);
  await openAllTabs(page);
  await expect(page.getByText(/Error de renderizado/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('DEF-24: al cambiar a un equipo donde el jugador no está, se informa "Jugador no encontrado"', async ({ page }) => {
  const errors = collectErrors(page);
  await openProfile(page);
  await expect(page.locator('main h1').first()).toHaveText(player.name);
  await page.getByRole('button', { name: /Primera \(demo\)/ }).first().click();
  await page.getByRole('button', { name: FEMENINO.name }).click();
  await expect(page.getByTestId('profile-not-found')).toBeVisible();
  await expect(page.locator('main').getByText(player.name)).toHaveCount(0);
  expect(await mockNamesSeen(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('DEF-24: al pasar de un jugador a otro no quedan datos del anterior', async ({ page }) => {
  const errors = collectErrors(page);
  await openProfile(page);
  await expect(page.locator('main h1').first()).toHaveText(player.name);
  await setDemoKeys(page, { fieldlab_demo_scenario: 'lento' });
  await page.locator('main').getByRole('button', { name: 'Volver' }).click();
  await expect(page.locator('main h1', { hasText: player.name })).toHaveCount(0);
  await page.evaluate(() => window.__h1Seen.clear());
  await clickPlayer(page, other);
  await expect(page.locator('main h1').first()).toHaveText(other.name, { timeout: 15000 });
  // Desde que se abrió el perfil nuevo, el encabezado nunca mostró al jugador anterior.
  expect(await page.evaluate(() => [...window.__h1Seen])).not.toContain(player.name);
  expect(errors).toEqual([]);
});

for (const width of WIDTHS) {
  test.describe(`perfil a ${width} px`, () => {
    test.use({ viewport: { width, height: 800 } });
    test(`el perfil se recorre sin errores a ${width} px`, async ({ page }) => {
      const errors = collectErrors(page);
      await openProfile(page);
      await expect(page.locator('main h1').first()).toHaveText(player.name);
      await openAllTabs(page);
      await expect(page.getByText(/Error de renderizado/)).toHaveCount(0);
      const overflow = await page.evaluate(w => Math.max(innerWidth, document.documentElement.scrollWidth) - w, width);
      test.info().annotations.push({ type: 'medición', description: `desborde horizontal ${overflow} px (el encabezado global es DEF-25)` });
      expect(errors).toEqual([]);
    });
  });
}

// Observaciones del CTO sobre el PR #3.

test('sin equipo del servidor el perfil informa la situación en vez de quedar cargando', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  // La lectura de equipos falla: la app queda con los equipos por defecto (no son del servidor).
  await setDemoKeys(page, { fieldlab_demo_fail_tables: 'teams' });
  await page.reload();
  await page.getByTestId('demo-banner').waitFor();
  const row = page.locator('main button').filter({ hasText: new RegExp(MOCK_NAMES.join('|')) }).first();
  await row.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await row.click();
  // Antes de la corrección quedaba en "Cargando jugador..." indefinidamente.
  await expect(page.getByTestId('profile-loading')).toHaveCount(0, { timeout: 10000 });
  await expect(page.getByTestId('profile-no-team')).toBeVisible();
  expect(errors).toEqual([]);
});

test('con "Jugador no encontrado" se detiene el refresco periódico de 30 s', async ({ page }) => {
  const errors = collectErrors(page);
  await page.clock.install();
  await openProfile(page);
  await expect(page.locator('main h1').first()).toHaveText(player.name);
  await expect(page.getByTestId('profile-acwr')).toContainText(/ACWR \d+\.\d{2}/);
  const reads = () => page.evaluate(() => (window.__fieldlabDemoReads || []).filter(t => t === 'loads').length);
  // Control positivo: con el jugador presente, el refresco vuelve a leer las cargas.
  const first = await reads();
  await page.clock.fastForward('00:31');
  await expect.poll(reads).toBeGreaterThan(first);
  // Al cambiar a un equipo donde el jugador no está, el refresco se detiene.
  await page.getByRole('button', { name: /Primera \(demo\)/ }).first().click();
  await page.getByRole('button', { name: FEMENINO.name }).click();
  await expect(page.getByTestId('profile-not-found')).toBeVisible();
  const before = await reads();
  await page.clock.fastForward('01:05');
  await page.clock.fastForward('01:05');
  await expect(page.getByTestId('profile-not-found')).toBeVisible();
  expect(await reads()).toBe(before);
  expect(errors).toEqual([]);
});
