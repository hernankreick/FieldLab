import { defineConfig } from '@playwright/test';

// E2E aislado: corre contra el build DEMO servido en localhost, con datos
// ficticios en memoria. Nunca apunta a producción ni a Supabase.
// La suite manual contra un entorno desplegado está en playwright.live.config.js.

const PORT = 4174;
const BASE_URL = `http://127.0.0.1:${PORT}`;

// En entornos con Chromium preinstalado fuera de Playwright (por ejemplo el
// sandbox de desarrollo) se puede indicar su ruta. En CI se usa el de Playwright.
const chromiumExecutable = process.env.PW_CHROMIUM_EXECUTABLE || undefined;

const mobile = { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 1 };

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    headless: true,
    trace: 'off',
    screenshot: 'only-on-failure',
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    serviceWorkers: 'block',
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', isMobile: true, ...mobile, launchOptions: { executablePath: chromiumExecutable } },
    },
    {
      name: 'webkit',
      use: { browserName: 'webkit', isMobile: true, ...mobile },
    },
  ],
  webServer: {
    command: 'npm run build:demo && npm run preview:demo',
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 240000,
    // Variables vacías: aunque el entorno tuviera credenciales, el build demo no las usa.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  },
});
