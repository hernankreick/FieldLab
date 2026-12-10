import { test, expect } from '@playwright/test';
import { readDb, todayUtc, PRIMERA, SEED } from './helpers.js';

const player = SEED.players.filter(p => p.team_id === PRIMERA.id).sort((a, b) => a.name.localeCompare(b.name))[0];

async function fresh(page, path) {
  await page.goto('/');
  await page.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('fieldlab_')).forEach(k => localStorage.removeItem(k)); });
  await page.goto(path);
  await page.getByTestId('demo-banner').waitFor();
}

test('QR de RPE: el jugador elige su RPE y se guarda una fila en loads', async ({ page }) => {
  await fresh(page, `/rpe/${PRIMERA.id}`);
  await page.getByRole('button', { name: player.name }).click();
  const before = (await readDb(page)).loads.filter(l => l.player_id === player.id && l.date === todayUtc()).length;
  await page.getByRole('button', { name: /Moderado/ }).click();
  await expect(page.getByText(/quedó registrado/i)).toBeVisible();
  const rows = (await readDb(page)).loads.filter(l => l.player_id === player.id && l.date === todayUtc());
  expect(rows.length).toBe(before + 1);
  // El valor guardado NO se valida: DEF-01/DEF-22 (escala 1-5 x 2 en lugar de CR-10, RPE y sRPE
  // en la misma columna) dependen de una decisión de producto pendiente. Solo se verifica que se guarde una fila.
  test.info().annotations.push({ type: 'defecto', description: 'DEF-01/DEF-22: el valor de loads.value no se valida hasta definir la escala' });
});

test('QR de RPE con un id sin formato muestra el aviso de QR inválido', async ({ page }) => {
  await fresh(page, '/rpe/abc');
  await expect(page.getByText(/QR inválido/i)).toBeVisible();
});

test('QR Hooper: el jugador completa los 4 pasos y envía', async ({ page }) => {
  test.info().annotations.push({ type: 'defecto', description: 'DEF-18: esta prueba NO valida la persistencia contra el esquema real; el esquema versionado rechazaría soreness/score/active_zones y la demo los acepta' });
  await fresh(page, `/hooper/${PRIMERA.id}`);
  await page.getByRole('button', { name: player.name }).click();
  for (let step = 0; step < 4; step += 1) {
    await page.locator('button.min-h-\\[64px\\]').first().click();
  }
  await page.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText(/reporte fue enviado/i)).toBeVisible();
  const rows = (await readDb(page)).wellness.filter(w => w.player_id === player.id);
  expect(rows.some(w => w.score != null)).toBe(true);
});

test('Wellness personal (QR del jugador): envía el reporte', async ({ page }) => {
  const q = new URLSearchParams({ player_id: player.id, player_name: player.name });
  await fresh(page, `/wellness?${q}`);
  await page.getByRole('button', { name: /enviar reporte/i }).click();
  await expect(page.getByText(/reporte enviado/i)).toBeVisible();
});
