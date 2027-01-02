import { defineConfig, devices } from '@playwright/test';

// Suite MANUAL contra un entorno desplegado (no corre en CI).
// Uso: E2E_BASE_URL=... E2E_EMAIL=... E2E_PASSWORD=... npm run test:e2e:live
// Usar solo una cuenta de prueba dedicada; nunca escribir credenciales en el repo.

const missing = ['E2E_BASE_URL', 'E2E_EMAIL', 'E2E_PASSWORD'].filter(name => !process.env[name]);
if (missing.length) {
  throw new Error(`Faltan variables de entorno para la suite live: ${missing.join(', ')}`);
}

export default defineConfig({
  testDir: './tests/live',
  fullyParallel: false,
  retries: 0,
  timeout: 30000,
  use: {
    baseURL: process.env.E2E_BASE_URL,
    headless: true,
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
