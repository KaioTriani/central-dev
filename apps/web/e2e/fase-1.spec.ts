import { expect, test, type Page } from '@playwright/test';
import { freshTotp, loadState, SLUG_A, SLUG_B } from './support';

test.describe.configure({ mode: 'serial' });

async function loginWithPassword(page: Page, email: string, pass: string) {
  await page.goto('/entrar');
  await page.getByRole('tab', { name: 'Senha' }).click();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(pass);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

async function loginAdmin(page: Page) {
  const { admin } = loadState();
  await loginWithPassword(page, admin.email, admin.password);
  await expect(page).toHaveURL(/\/clubes$/);
}

async function passMfa(page: Page) {
  await expect(page.getByRole('heading', { name: 'Código de verificação' })).toBeVisible();
  await page.getByLabel('Código do aplicativo').fill(await freshTotp());
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).not.toHaveURL(/\/entrar\/verificar/);
}

/** Painel (section) cujo título começa com o texto dado. */
const panel = (page: Page, title: RegExp) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name: title }) });

const ATHLETE = 'Atleta Sintético Etoe';
let athleteUrl = '';

test('admin entra com senha e código, vê os dois clubes e troca entre eles', async ({ page }) => {
  await loginAdmin(page);
  await expect(page.getByRole('link', { name: /E2E Clube A/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /E2E Clube B/ })).toBeVisible();

  await page.getByRole('link', { name: /E2E Clube A/ }).click();
  await passMfa(page);
  await expect(page).toHaveURL(new RegExp(`/${SLUG_A}$`));
  await expect(page.getByText('E2E Clube A').first()).toBeVisible();

  await page.goto('/clubes');
  await page.getByRole('link', { name: /E2E Clube B/ }).click();
  await expect(page).toHaveURL(new RegExp(`/${SLUG_B}$`));
  await expect(page.getByText('E2E Clube B').first()).toBeVisible();
});

test('admin cadastra temporada, categoria, atleta e consentimento', async ({ page }) => {
  await loginAdmin(page);
  await page.goto(`/${SLUG_A}/competicoes`);
  await passMfa(page);
  await page.goto(`/${SLUG_A}/competicoes`);

  const seasons = panel(page, /^Temporadas/);
  await seasons.getByText('Cadastrar temporada').click();
  await seasons.getByLabel('Nome *').fill('2027');
  await seasons.getByLabel('Início *').fill('2027-01-01');
  await seasons.getByLabel('Fim *').fill('2027-12-31');
  await seasons.getByLabel('Temporada atual').check();
  await seasons.getByRole('button', { name: 'Salvar' }).click();
  await expect(seasons.getByRole('cell', { name: '2027 (atual)' })).toBeVisible();

  const categories = panel(page, /^Categorias/);
  await categories.getByText('Cadastrar categoria').click();
  await categories.getByLabel('Nome *').fill('Sub-15');
  await categories.getByRole('button', { name: 'Salvar' }).click();
  await expect(categories.getByRole('cell', { name: 'Sub-15' })).toBeVisible();

  await page.goto(`/${SLUG_A}/elenco/novo`);
  await page.getByLabel('Nome completo *').fill(ATHLETE);
  await page.getByLabel('Data de nascimento *').fill('2012-03-03');
  await page.getByLabel('Nome do responsável *').fill('Responsável Sintético Etoe');
  await page.getByLabel('E-mail').fill(`responsavel@e2e.central.invalid`);
  await page.getByRole('button', { name: 'Cadastrar atleta' }).click();
  await expect(page).toHaveURL(new RegExp(`/${SLUG_A}/elenco/[0-9a-f-]{36}$`));
  athleteUrl = page.url();

  const consents = panel(page, /^Consentimentos/);
  await consents.getByText('Registrar consentimento').click();
  await consents.getByLabel('Finalidade *').selectOption('cadastro');
  await consents.getByRole('button', { name: 'Registrar' }).click();
  await expect(consents.getByText('Autorizado')).toBeVisible();

  await page.goto(`/${SLUG_A}/elenco`);
  const row = page.getByRole('row', { name: new RegExp(ATHLETE) });
  await expect(row.getByText('Ok')).toBeVisible();
});

test('responsável autoriza pelo link sem login', async ({ page, browser }) => {
  await loginAdmin(page);
  await page.goto(athleteUrl);
  await passMfa(page);
  await page.goto(athleteUrl);

  const consents = panel(page, /^Consentimentos/);
  await consents.getByText('Enviar link ao responsável').click();
  await consents
    .getByLabel('Responsável *', { exact: true })
    .selectOption({ label: 'Responsável Sintético Etoe' });
  await consents.getByLabel('Vídeo para análise de desempenho').check();
  await consents.getByRole('button', { name: 'Gerar link' }).click();
  const message = await consents.locator('p.break-all').textContent();
  const url = /https?:\/\/\S+\/consentimento\/[0-9a-f]{64}/.exec(message ?? '')?.[0];
  expect(url).toBeTruthy();

  const guardian = await browser.newContext();
  const g = await guardian.newPage();
  await g.goto(new URL(url ?? '').pathname);
  await expect(g.getByRole('heading', { name: 'Autorização do responsável' })).toBeVisible();
  await g
    .getByRole('group', { name: 'Cadastro e dados esportivos' })
    .getByLabel('Autorizo', { exact: true })
    .check();
  await g
    .getByRole('group', { name: 'Vídeo para análise de desempenho' })
    .getByLabel('Não autorizo', { exact: true })
    .check();
  await g.getByLabel(/Declaro que sou o responsável legal/).check();
  await g.getByRole('button', { name: 'Enviar respostas' }).click();
  await expect(g.getByText('Respostas registradas')).toBeVisible();
  await g.reload();
  await expect(g.getByRole('heading', { name: 'Este pedido já foi respondido' })).toBeVisible();
  await guardian.close();

  await page.reload();
  await expect(panel(page, /^Consentimentos/).getByText('Negado')).toBeVisible();
});

test('observador vê só nomes públicos e não enxerga outro clube', async ({ page }) => {
  const { observer } = loadState();
  await loginWithPassword(page, observer.email, observer.password);
  await expect(page).toHaveURL(new RegExp(`/${SLUG_A}$`));

  await page.goto(`/${SLUG_A}/elenco`);
  await expect(page.getByRole('link', { name: 'Cadastrar atleta' })).toHaveCount(0);
  await expect(page.getByText(ATHLETE)).toHaveCount(0);
  await expect(page.getByRole('cell', { name: 'A. S. E.' })).toBeVisible();

  await page.goto(`/${SLUG_B}`);
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
});
