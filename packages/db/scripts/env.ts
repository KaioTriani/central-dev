import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
let loaded = false;

/**
 * Lê o arquivo de ambiente. Padrão: apps/web/.env.local (banco de teste).
 * Para outro banco, aponte o arquivo (caminho relativo à raiz do repositório):
 *   DB_ENV_FILE=apps/web/.env.producao pnpm --filter @central/db migrate
 */
export function loadEnv(): void {
  if (loaded) return;
  const chosen = process.env.DB_ENV_FILE;
  const envFile = resolve(repoRoot, chosen ?? 'apps/web/.env.local');
  if (chosen && !existsSync(envFile))
    throw new Error(`Arquivo de ambiente não encontrado: ${chosen}`);
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  loaded = true;
}

/** CENTRAL_ENV do arquivo: teste, homologacao ou producao. */
export function environment(): string {
  loadEnv();
  return process.env.CENTRAL_ENV ?? 'teste';
}

/** Abre conexão com DATABASE_URL e mostra qual banco está sendo usado. */
export async function connect(): Promise<pg.Client> {
  loadEnv();
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL não definida. Preencha o arquivo de ambiente (veja .env.example).',
    );
  }
  const parsed = new URL(url);
  console.warn(
    `Banco: ${decodeURIComponent(parsed.username)}@${parsed.hostname} · ambiente: ${environment()}`,
  );
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();
  return client;
}
