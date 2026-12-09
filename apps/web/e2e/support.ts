import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const envFile = join(import.meta.dirname, '..', '.env.local');
if (existsSync(envFile)) process.loadEnvFile(envFile);

export const EMAIL_DOMAIN = 'e2e.central.invalid';
export const SLUG_A = 'e2e-a';
export const SLUG_B = 'e2e-b';
const STATE_FILE = join(import.meta.dirname, '.state.json');

export interface E2EState {
  admin: { email: string; password: string; totpSecret: string };
  observer: { email: string; password: string };
  lastCode: string;
}

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Variável ${name} ausente (apps/web/.env.local ou ambiente do CI).`);
  return v;
}

export function adminClient(): SupabaseClient {
  return createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function anonClient(): SupabaseClient {
  return createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('NEXT_PUBLIC_SUPABASE_ANON_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const password = () => randomBytes(15).toString('base64url');

export function saveState(s: E2EState) {
  writeFileSync(STATE_FILE, JSON.stringify(s), { mode: 0o600 });
}
export function loadState(): E2EState {
  return JSON.parse(readFileSync(STATE_FILE, 'utf8')) as E2EState;
}

/** Código TOTP (RFC 6238, SHA-1, 6 dígitos, 30 s) a partir da chave base32. */
export function totp(secret: string, at = Date.now()): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret.replace(/=+$/, '').toUpperCase()]
    .map((c) => alphabet.indexOf(c).toString(2).padStart(5, '0'))
    .join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const h = createHmac('sha1', key).update(counter).digest();
  const o = (h[h.length - 1] ?? 0) & 15;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
}

/** Código ainda não usado: espera a próxima janela se o atual já foi gasto. */
export async function freshTotp(): Promise<string> {
  const s = loadState();
  let code = totp(s.admin.totpSecret);
  while (code === s.lastCode) {
    await new Promise((r) => setTimeout(r, 2_000));
    code = totp(s.admin.totpSecret);
  }
  saveState({ ...s, lastCode: code });
  return code;
}

/** Apaga clubes e contas de execuções anteriores. */
export async function cleanup(db: SupabaseClient) {
  const { error } = await db.from('tenants').delete().like('slug', 'e2e-%');
  if (error) throw new Error(`Limpeza dos clubes e2e falhou: ${error.message}`);
  const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
  for (const u of data.users.filter((x) => x.email?.endsWith(`@${EMAIL_DOMAIN}`))) {
    await db.from('memberships').delete().eq('user_id', u.id);
    await db.from('profiles').delete().eq('id', u.id);
    await db.auth.admin.deleteUser(u.id);
  }
}
