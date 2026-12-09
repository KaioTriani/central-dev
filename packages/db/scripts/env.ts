import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

/** Lê apps/web/.env.local (se existir) e abre conexão com DATABASE_URL. */
export async function connect(): Promise<pg.Client> {
  const envFile = fileURLToPath(new URL('../../../apps/web/.env.local', import.meta.url));
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL não definida. Preencha apps/web/.env.local (veja .env.example).');
  }
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();
  return client;
}
