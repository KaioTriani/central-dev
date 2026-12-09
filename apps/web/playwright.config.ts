import { defineConfig, devices } from '@playwright/test';

/**
 * Testes de ponta a ponta (plano da Fase 1, tarefa 38).
 * Rodam contra o Supabase configurado em .env.local (ou variáveis de ambiente no CI).
 * O global-setup cria clubes e contas descartáveis (e2e-*); o teardown apaga tudo.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',
  use: {
    baseURL: 'http://localhost:3100',
    locale: 'pt-BR',
    timezoneId: 'America/Fortaleza',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:3100/entrar',
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
