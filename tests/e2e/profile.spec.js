import { test, expect } from '@playwright/test';
import { openApp, collectErrors, MOCK_NAMES, PRIMERA, SEED } from './helpers.js';

const player = SEED.players.filter(p => p.team_id === PRIMERA.id).sort((a, b) => a.name.localeCompare(b.name))[0];

async function openProfile(page) {
  await openApp(page);
  await expect(page.locator('main').getByText(player.name).first()).toBeVisible();
  await page.waitForTimeout(1000);
  await page.locator('main').getByText(player.name).last().click();
}

test('DEF-24: el perfil de un jugador real se abre y se mantiene sin romper la app', async ({ page }) => {
  test.fail(true, 'DEF-24: displayAcwr usa player.acwr (inexistente para jugadores de Supabase) y toFixed() lanza TypeError');
  test.info().annotations.push({ type: 'defecto', description: 'DEF-24' });
  await openProfile(page);
  await page.waitForTimeout(4000);
  await expect(page.getByText(/Error de renderizado/)).toHaveCount(0);
  await expect(page.locator('main h1').first()).toHaveText(player.name);
});

test('DEF-04: el perfil nunca muestra la identidad de un jugador inventado', async ({ page }) => {
  test.fail(true, 'DEF-04: mientras carga, el perfil muestra PLAYERS[0] del archivo de datos de ejemplo');
  test.info().annotations.push({ type: 'defecto', description: 'DEF-04' });
  await openProfile(page);
  const seen = new Set();
  for (let i = 0; i < 20; i += 1) {
    const text = await page.locator('body').innerText();
    MOCK_NAMES.filter(n => text.includes(n)).forEach(n => seen.add(n));
    await page.waitForTimeout(100);
  }
  expect([...seen]).toEqual([]);
});

test('DEF-19: el perfil carga wellness y cargas sin errores de JavaScript', async ({ page }) => {
  test.fail(true, 'DEF-19: PlayerProfile llama .catch() sobre el query builder (TypeError)');
  test.info().annotations.push({ type: 'defecto', description: 'DEF-19' });
  const errors = collectErrors(page);
  await openProfile(page);
  await page.waitForTimeout(3000);
  expect(errors.filter(e => /catch is not a function/.test(e))).toEqual([]);
});
