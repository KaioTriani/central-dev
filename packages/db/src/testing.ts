import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import type { Role } from '@central/domain';
import { listMigrations } from './migrations';

/** Postgres em memória (PGlite) com o shim do Supabase e todas as migrações aplicadas. */
export async function createTestDb(): Promise<PGlite> {
  const db = new PGlite();
  const shim = readFileSync(
    fileURLToPath(new URL('../supabase-shim.sql', import.meta.url)),
    'utf8',
  );
  await db.exec(shim);
  for (const migration of listMigrations()) {
    try {
      await db.exec(migration.sql);
    } catch (error) {
      throw new Error(`Falha na migração ${migration.name}: ${(error as Error).message}`, {
        cause: error,
      });
    }
  }
  return db;
}

/**
 * Executa `fn` como um usuário logado (papel `authenticated`, JWT com sub = userId),
 * exatamente como o Supabase faz numa requisição. A transação é desfeita no fim.
 */
export async function asUser<T>(
  db: PGlite,
  userId: string,
  fn: (tx: Transaction) => Promise<T>,
): Promise<T> {
  let result: T | undefined;
  const rollback = new Error('rollback');
  try {
    await db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId]);
      await tx.exec('set local role authenticated');
      result = await fn(tx);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  }
  return result as T;
}

let counter = 0;
export function uuid(): string {
  return crypto.randomUUID();
}

export interface SeededTenant {
  tenantId: string;
  slug: string;
  /** usuário por perfil, todos membros ativos */
  users: Record<Role, string>;
  /** uma linha de cada tabela de clube, para os testes de isolamento */
  rows: Record<string, string>;
}

const ALL_ROLES: Role[] = [
  'admin',
  'treinador',
  'auxiliar',
  'analista',
  'preparador',
  'diretor',
  'observador',
  'operador',
];

/** Cria um clube com um usuário de cada perfil e uma linha em cada tabela de clube. */
export async function seedTenant(db: PGlite, label: string): Promise<SeededTenant> {
  counter += 1;
  const slug = `${label}-${counter}`;
  const tenantId = uuid();
  await db.query(`insert into public.tenants (id, slug, name) values ($1, $2, $3)`, [
    tenantId,
    slug,
    `Clube ${label}`,
  ]);

  const users = {} as Record<Role, string>;
  for (const role of ALL_ROLES) {
    const userId = uuid();
    const email = `${role}.${slug}@teste.local`;
    await db.query(`insert into auth.users (id, email) values ($1, $2)`, [userId, email]);
    await db.query(`insert into public.profiles (id, name, email) values ($1, $2, $3)`, [
      userId,
      `${role} ${label}`,
      email,
    ]);
    await db.query(
      `insert into public.memberships (tenant_id, user_id, role, status) values ($1, $2, $3, 'ativo')`,
      [tenantId, userId, role],
    );
    users[role] = userId;
  }

  const rows: Record<string, string> = {};
  const insert = async (table: string, values: Record<string, unknown>) => {
    const id = uuid();
    const cols = ['id', 'tenant_id', ...Object.keys(values)];
    const params = [id, tenantId, ...Object.values(values)];
    const placeholders = params.map((_, i) => `$${i + 1}`).join(', ');
    await db.query(
      `insert into public.${table} (${cols.join(', ')}) values (${placeholders})`,
      params,
    );
    rows[table] = id;
    return id;
  };

  await insert('subscriptions', { plan_id: 'piloto' });
  await insert('tenant_sports', { sport_id: 'football' });
  const seasonId = await insert('seasons', {
    name: '2027',
    starts_on: '2027-01-01',
    ends_on: '2027-12-31',
  });
  const categoryId = await insert('categories', { sport_id: 'football', name: 'Sub-15' });
  const competitionId = await insert('competitions', {
    name: 'Competição teste',
    season_id: seasonId,
    category_id: categoryId,
  });
  const opponentId = await insert('opponents', { name: 'Adversário teste' });
  const venueId = await insert('venues', { name: 'Campo teste' });
  await insert('staff_members', { name: 'Pessoa da comissão', function: 'Treinador' });
  await insert('calendar_events', {
    type: 'jogo',
    title: 'Jogo teste',
    starts_at: '2027-03-01T15:00:00Z',
    venue_id: venueId,
    opponent_id: opponentId,
    competition_id: competitionId,
    category_id: categoryId,
  });

  // Atletas: nomes claramente sintéticos, só para testes.
  const athleteId = await insert('athletes', {
    full_name: `Atleta Sintético ${label}`,
    display_name: `Sintético ${label}`,
  });
  await db.query(
    `insert into public.athlete_private (id, tenant_id, birth_date) values ($1, $2, '2012-05-10')`,
    [athleteId, tenantId],
  );
  rows.athlete_private = athleteId;
  const guardianId = await insert('guardians', {
    full_name: `Responsável Sintético ${label}`,
    email: `responsavel.${slug}@teste.local`,
  });
  await insert('guardian_links', {
    athlete_id: athleteId,
    guardian_id: guardianId,
    relationship: 'mãe',
  });
  await insert('consents', {
    athlete_id: athleteId,
    guardian_id: guardianId,
    scope: 'cadastro',
    granted: true,
    method: 'termo_digitalizado',
    terms_version: 'teste-1',
  });
  await insert('support_grants', {
    admin_user_id: users.admin,
    reason: 'fixture de teste do seed',
  });
  await insert('consent_requests', {
    athlete_id: athleteId,
    guardian_id: guardianId,
    token_hash: `hash-fixture-${slug}`,
    scopes: '{imagem_interna}',
    terms_version: 'teste-1',
  });
  const squadId = await insert('squads', {
    season_id: seasonId,
    category_id: categoryId,
    name: 'Sub-15 2027',
  });
  await insert('squad_entries', { squad_id: squadId, athlete_id: athleteId, shirt_number: 10 });
  await insert('data_subject_requests', {
    athlete_id: athleteId,
    type: 'acesso',
    requested_by_name: 'Responsável Sintético',
  });
  const log = await db.query<{ id: number }>(
    `insert into public.access_logs (tenant_id, athlete_id, action) values ($1, $2, 'view') returning id`,
    [tenantId, athleteId],
  );
  rows.access_logs = String(log.rows[0]!.id);

  // memberships e audit_log já têm linhas criadas acima
  const membership = await db.query<{ id: string }>(
    `select id from public.memberships where tenant_id = $1 limit 1`,
    [tenantId],
  );
  rows.memberships = membership.rows[0]!.id;
  const audit = await db.query<{ id: number }>(
    `select id from public.audit_log where tenant_id = $1 limit 1`,
    [tenantId],
  );
  rows.audit_log = String(audit.rows[0]!.id);

  return { tenantId, slug, users, rows };
}

/** Tabelas do schema public que têm a coluna tenant_id. */
export async function tenantTables(db: PGlite): Promise<string[]> {
  const result = await db.query<{ table_name: string }>(`
    select c.table_name
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'tenant_id' and t.table_type = 'BASE TABLE'
    order by c.table_name
  `);
  return result.rows.map((r) => r.table_name);
}

export type QueryOutcome =
  | { ok: true; rows: unknown[]; affected: number }
  | { ok: false; code: string | undefined; message: string };

/** Executa uma consulta dentro de um savepoint: um erro não aborta a transação inteira. */
export async function tryQuery(
  tx: Transaction,
  sql: string,
  params: unknown[] = [],
): Promise<QueryOutcome> {
  await tx.exec('savepoint probe');
  try {
    const r = await tx.query(sql, params);
    await tx.exec('release savepoint probe');
    return { ok: true, rows: r.rows, affected: r.affectedRows ?? 0 };
  } catch (e) {
    await tx.exec('rollback to savepoint probe');
    const err = e as { code?: string; message: string };
    return { ok: false, code: err.code, message: err.message };
  }
}

/** Como asUser, mas confirma a transação (para testar efeitos que precisam persistir). */
export async function asUserCommitted<T>(
  db: PGlite,
  userId: string,
  fn: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId]);
    await tx.exec('set local role authenticated');
    const result = await fn(tx);
    await tx.exec('reset role');
    return result;
  });
}
