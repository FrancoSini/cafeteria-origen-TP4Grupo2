import { defineConfig, devices } from '@playwright/test';

/**
 * E2E (CA-81): levanta el servidor real con NODE_ENV=test y una base PGlite
 * en memoria (scripts/servidor-e2e.ts), así que no hace falta Docker.
 *
 * Navegador: `npx playwright install chromium` la primera vez. Si ya tenés
 * Chrome instalado y no querés descargar nada, definí PW_CHROME_PATH con la
 * ruta del ejecutable.
 */
const PUERTO = 3100;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: process.env.PW_CHROME_PATH ? { executablePath: process.env.PW_CHROME_PATH } : {},
      },
    },
  ],
  webServer: {
    command: 'npm run servidor:e2e',
    url: `http://localhost:${PUERTO}/api/salud`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: { PORT: String(PUERTO) },
  },
});
