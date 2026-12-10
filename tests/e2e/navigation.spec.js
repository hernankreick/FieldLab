import { test, expect } from '@playwright/test';
import { openApp, NAV_LABELS, WIDTHS, collectErrors } from './helpers.js';

// Ancho mínimo que hoy impone el encabezado del Dashboard (DEF-25). Ese caso se
// mide aparte con un fallo esperado para no ocultar desbordes nuevos en el resto.
const DASHBOARD_MIN_WIDTH = 397;

// Navega con un click sobre el elemento: con DEF-25 el viewport de layout es
// más ancho que la pantalla y la barra fija queda fuera del área visible.
async function navigate(page, label) {
  await page.evaluate(i => document.querySelectorAll('nav button')[i].click(), NAV_LABELS.indexOf(label));
}

for (const width of WIDTHS) {
  test.describe(`${width} px`, () => {
  test.use({ viewport: { width, height: 844 } });
  test(`las 10 vistas renderizan sin errores ni desborde a ${width} px`, async ({ page }) => {
    const errors = collectErrors(page);
    await openApp(page);
    const metrics = [];
    for (const label of NAV_LABELS) {
      await navigate(page, label);
      await expect(page.locator('main')).not.toBeEmpty();
      await expect(page.getByTestId('demo-banner')).toBeAttached();
      await page.waitForTimeout(300);
      const m = await page.evaluate(() => {
        const smallControls = [...document.querySelectorAll('button, a, input, select, textarea')].filter(el => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && el.type !== 'range' && (r.width < 44 || r.height < 44);
        }).length;
        const smallInputs = [...document.querySelectorAll('input:not([type=file]):not([type=range]), select, textarea')]
          .filter(el => el.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(el).fontSize) < 16).length;
        const visibleTabs = [...document.querySelectorAll('nav button')].filter(b => {
          const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= visualViewport.width;
        }).length;
        return { layoutWidth: innerWidth, overflowX: Math.max(document.documentElement.scrollWidth, innerWidth), smallControls, smallInputs, visibleTabs };
      });
      m.overflowX -= width;
      metrics.push({ view: label, ...m });
      if (!(label === 'Dashboard' && width < DASHBOARD_MIN_WIDTH)) {
        expect(m.overflowX, `desborde horizontal en ${label} (layout ${m.layoutWidth}px)`).toBeLessThanOrEqual(0);
      }
    }
    expect(errors, 'errores de página').toEqual([]);
    await test.info().attach(`metricas-${width}.json`, { body: JSON.stringify(metrics, null, 2), contentType: 'application/json' });
  });
  });
}

test('DEF-10: las 10 pestañas de navegación son visibles a 390 px', async ({ page }) => {
  test.fail(true, 'DEF-10: la barra inferior oculta pestañas fuera de pantalla');
  test.info().annotations.push({ type: 'defecto', description: 'DEF-10' });
  await openApp(page);
  const visible = await page.evaluate(() => [...document.querySelectorAll('nav button')]
    .filter(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= visualViewport.width; }).length);
  expect(visible).toBe(10);
});

test.describe('DEF-25 a 375 px', () => {
  test.use({ viewport: { width: 375, height: 812 } });
  test('DEF-25: el Dashboard entra en una pantalla de 375 px sin agrandar el layout', async ({ page }) => {
    test.fail(true, 'DEF-25: el encabezado del Dashboard fuerza un ancho de 397 px');
    test.info().annotations.push({ type: 'defecto', description: 'DEF-25' });
    await openApp(page);
    await page.waitForTimeout(1000);
    // Chromium (isMobile) agranda el viewport de layout; WebKit deja innerWidth en 375 y el
    // contenido desborda. Se mide el mayor de los dos para que el criterio no dependa del motor.
    const width = await page.evaluate(() => Math.max(innerWidth, document.documentElement.scrollWidth));
    expect(width).toBeLessThanOrEqual(375);
  });
});
