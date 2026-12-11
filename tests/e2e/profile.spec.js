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
  await row.click();
}

async function openProfile(page, p = player, query = '') {
  await openApp(page, query);
  await page.waitForTimeout(1000);
  await clickPlayer(page, p);
}

async function mockNamesSeen(page, samples = 20) {
  const seen = new Set();
  for (let i = 0; i < samples; i += 1) {
    const text = await page.locator('body').innerText();
    MOCK_NAMES.filter(n => text.includes(n)).forEach(n => seen.add(n));
    await page.waitForTimeout(100);
  }
  return [...seen];
}

async function openAllTabs(page) {
  for (const tab of TABS) {
    await page.locator('main').getByRole('button', { name: tab, exact: true }).click();
    await page.waitForTimeout(300);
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
  await page.waitForTimeout(1500);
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
  await page.waitForTimeout(500);
  await clickPlayer(page, player);
  await expect(page.getByTestId('profile-loading')).toBeVisible();
  expect(await mockNamesSeen(page, 10)).toEqual([]);
  await expect(page.locator('main h1').first()).toHaveText(player.name, { timeout: 15000 });
});

test('DEF-24: con error de lectura el perfil muestra el error, sin jugador de ejemplo ni caída', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.waitForTimeout(1000);
  await expect(page.locator('main').getByText(player.name).first()).toBeVisible();
  await setDemoKeys(page, { fieldlab_demo_scenario: 'error-lectura' });
  await clickPlayer(page, player);
  await expect(page.getByTestId('profile-error')).toBeVisible();
  expect(await mockNamesSeen(page, 5)).toEqual([]);
  await expect(page.getByText(/Error de renderizado/)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('DEF-19: si fallan wellness y cargas se informa el error y no se muestran como vacíos', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.waitForTimeout(1000);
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
  await page.waitForTimeout(1000);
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
  await page.waitForTimeout(1500);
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
  await page.waitForTimeout(1000);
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
  expect(await mockNamesSeen(page, 5)).toEqual([]);
  expect(errors).toEqual([]);
});

test('DEF-24: al pasar de un jugador a otro no quedan datos del anterior', async ({ page }) => {
  const errors = collectErrors(page);
  await openProfile(page);
  await expect(page.locator('main h1').first()).toHaveText(player.name);
  await setDemoKeys(page, { fieldlab_demo_scenario: 'lento' });
  await page.locator('main').getByRole('button', { name: 'Volver' }).click();
  await clickPlayer(page, other);
  // Mientras el perfil nuevo carga, el encabezado nunca muestra al jugador anterior.
  const headings = new Set();
  for (let i = 0; i < 15; i += 1) {
    (await page.locator('main h1').allInnerTexts()).forEach(t => headings.add(t.trim()));
    await page.waitForTimeout(200);
  }
  expect([...headings]).not.toContain(player.name);
  await expect(page.locator('main h1').first()).toHaveText(other.name, { timeout: 15000 });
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
