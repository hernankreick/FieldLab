import { test, expect } from '@playwright/test';
import { openApp, goTo, readDb, todayUtc, MOCK_NAMES, FEMENINO, PRIMERA, SEED } from './helpers.js';

const primeraIds = new Set(SEED.players.filter(p => p.team_id === PRIMERA.id).map(p => p.id));

async function todayLoadsCount(page) {
  const t = await readDb(page);
  return t.loads.filter(l => l.date === todayUtc() && primeraIds.has(l.player_id)).length;
}

// Jugadores de Primera con al menos una fila de hoy (los que la vista toma "con RPE").
async function playersWithRpe(page) {
  await expect(page.locator('main').getByText(/\d+\/\d+ reportaron/i)).toBeVisible();
  const t = await readDb(page);
  return new Set(t.loads.filter(l => l.date === todayUtc() && primeraIds.has(l.player_id)).map(l => l.player_id)).size;
}

test.describe('Sesiones', () => {
  test('guardar sesión agrega una carga por jugador con RPE y confirma', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'Sesión');
    const withRpe = await playersWithRpe(page);
    expect(withRpe).toBeGreaterThan(0);
    const before = await todayLoadsCount(page);
    await page.getByRole('button', { name: /guardar sesión/i }).click();
    await expect(page.getByRole('button', { name: /sesión guardada/i })).toBeVisible();
    await expect.poll(() => todayLoadsCount(page)).toBe(before + withRpe);
  });

  test('los datos guardados persisten tras recargar y "Restablecer" vuelve al seed', async ({ page }) => {
    await openApp(page);
    await goTo(page, 'Sesión');
    await playersWithRpe(page);
    const before = await todayLoadsCount(page);
    await page.getByRole('button', { name: /guardar sesión/i }).click();
    await expect.poll(() => todayLoadsCount(page)).toBeGreaterThan(before);
    const after = await todayLoadsCount(page);
    await page.reload();
    await page.getByTestId('demo-banner').waitFor();
    expect(await todayLoadsCount(page)).toBe(after);
    await page.getByRole('button', { name: 'Opciones' }).click();
    await page.getByRole('button', { name: /restablecer datos/i }).click();
    await page.locator('nav button').first().waitFor();
    await expect.poll(() => todayLoadsCount(page)).toBe(before);
  });

  test('DEF-02: un doble toque en "Guardar sesión" no duplica registros', async ({ page }) => {
    test.fail(true, 'DEF-02: el botón no se bloquea y cada toque inserta de nuevo');
    test.info().annotations.push({ type: 'defecto', description: 'DEF-02' });
    await openApp(page);
    await goTo(page, 'Sesión');
    const withRpe = await playersWithRpe(page);
    const before = await todayLoadsCount(page);
    await page.getByRole('button', { name: /guardar sesión/i }).dblclick();
    await page.waitForTimeout(1500);
    expect(await todayLoadsCount(page)).toBe(before + withRpe);
  });

  test('DEF-03: con error de guardado la UI no confirma y muestra el error', async ({ page }) => {
    test.fail(true, 'DEF-03: se muestra "Sesión guardada" aunque fallen todos los inserts');
    test.info().annotations.push({ type: 'defecto', description: 'DEF-03' });
    await openApp(page, '?escenario=error-guardado');
    await expect(page.getByTestId('demo-scenario')).toContainText('Error al guardar');
    await goTo(page, 'Sesión');
    await playersWithRpe(page);
    await page.getByRole('button', { name: /guardar sesión/i }).click();
    await page.waitForTimeout(1500);
    await expect(page.locator('main').getByText(/sesión guardada/i)).toHaveCount(0);
    await expect(page.locator('main').getByText(/error|no se pudo/i).first()).toBeVisible();
  });
});

test.describe('Datos ficticios presentados como reales', () => {
  async function mockNamesVisible(page) {
    const text = await page.locator('main').innerText();
    return MOCK_NAMES.filter(n => text.includes(n));
  }

  test('con datos de la demo, el Dashboard muestra el plantel sembrado', async ({ page }) => {
    await openApp(page);
    const first = SEED.players.filter(p => p.team_id === PRIMERA.id).sort((a, b) => a.name.localeCompare(b.name))[0];
    await expect(page.getByText(first.name).first()).toBeVisible();
    expect(await mockNamesVisible(page)).toEqual([]);
  });

  test('DEF-04: con error de lectura no aparecen jugadores inventados', async ({ page }) => {
    test.fail(true, 'DEF-04: el Dashboard cae al plantel ficticio de src/data/players.js');
    test.info().annotations.push({ type: 'defecto', description: 'DEF-04' });
    await openApp(page, '?escenario=error-lectura');
    await page.waitForTimeout(1500);
    expect(await mockNamesVisible(page)).toEqual([]);
  });

  async function switchToEmptyTeam(page) {
    await page.getByRole('button', { name: /Primera \(demo\)/ }).first().click();
    await page.getByRole('button', { name: FEMENINO.name }).click();
    await expect(page.getByRole('button', { name: /Femenino \(demo/ }).first()).toBeVisible();
  }

  test('DEF-26: un cambio de equipo durante la carga no muestra jugadores del equipo anterior', async ({ page }) => {
    test.fail(true, 'DEF-26: la respuesta tardía del equipo anterior pisa la vista del equipo nuevo');
    test.info().annotations.push({ type: 'defecto', description: 'DEF-26' });
    await openApp(page, '?escenario=lento');
    await switchToEmptyTeam(page);
    await page.waitForTimeout(9000);
    const text = await page.locator('main').innerText();
    const primeraNames = SEED.players.filter(p => p.team_id === PRIMERA.id).map(p => p.name).filter(n => text.includes(n));
    expect(primeraNames).toEqual([]);
  });

  test('DEF-04: un equipo sin jugadores muestra un estado vacío, no jugadores inventados', async ({ page }) => {
    test.fail(true, 'DEF-04: el equipo vacío muestra el plantel ficticio');
    test.info().annotations.push({ type: 'defecto', description: 'DEF-04' });
    await openApp(page);
    const first = SEED.players.filter(p => p.team_id === PRIMERA.id).sort((a, b) => a.name.localeCompare(b.name))[0];
    await expect(page.getByText(first.name).first()).toBeVisible();
    await switchToEmptyTeam(page);
    await page.waitForTimeout(1500);
    expect(await mockNamesVisible(page)).toEqual([]);
  });

  test('DEF-04: Control de carga con error de lectura no muestra un ACWR inventado', async ({ page }) => {
    test.fail(true, 'DEF-04: ACWR usa MOCK_HISTORY cuando no hay datos');
    test.info().annotations.push({ type: 'defecto', description: 'DEF-04' });
    await openApp(page, '?escenario=error-lectura');
    await goTo(page, 'Carga');
    await page.waitForTimeout(1500);
    await expect(page.locator('main').getByText(/sin datos|no se pudo|error/i).first()).toBeVisible();
  });
});

test('Control de carga muestra un ACWR numérico con los datos de la demo', async ({ page }) => {
  await openApp(page);
  await goTo(page, 'Carga');
  await expect(page.getByText('ACWR actual')).toBeVisible();
  await expect(page.locator('main')).toContainText(/\d\.\d{2}/);
});

test('escenario de red lenta: los datos terminan de cargar', async ({ page }) => {
  await openApp(page, '?escenario=lento');
  await expect(page.getByTestId('demo-scenario')).toContainText('Red lenta');
  const first = SEED.players.filter(p => p.team_id === PRIMERA.id).sort((a, b) => a.name.localeCompare(b.name))[0];
  await expect(page.getByText(first.name).first()).toBeVisible({ timeout: 20000 });
});
