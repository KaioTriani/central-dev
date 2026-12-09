import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  asUser,
  asUserCommitted,
  createTestDb,
  seedTenant,
  tryQuery,
  uuid,
  type SeededTenant,
} from '../src/testing';

let db: PGlite;
let club: SeededTenant;

beforeAll(async () => {
  db = await createTestDb();
  club = await seedTenant(db, 'clube');
});

async function newAuthUser(email: string) {
  const id = uuid();
  await db.query(`insert into auth.users (id, email) values ($1, $2)`, [id, email]);
  return id;
}

describe('convites', () => {
  it('admin convida; o convite nasce pendente mesmo se pedirem ativo', async () => {
    await asUserCommitted(db, club.users.admin, (tx) =>
      tx.query(
        `insert into public.memberships (tenant_id, invited_email, role, status) values ($1, ' Nova.Analista@Teste.local ', 'analista', 'ativo')`,
        [club.tenantId],
      ),
    );
    const r = await db.query<{ status: string; invited_email: string; invited_by: string }>(
      `select status, invited_email, invited_by from public.memberships where invited_email like 'nova.analista%'`,
    );
    expect(r.rows[0]).toEqual({
      status: 'convidado',
      invited_email: 'nova.analista@teste.local',
      invited_by: club.users.admin,
    });
  });

  it('treinador não convida', async () => {
    const r = await asUser(db, club.users.treinador, (tx) =>
      tryQuery(
        tx,
        `insert into public.memberships (tenant_id, invited_email, role) values ($1, 'x@teste.local', 'observador')`,
        [club.tenantId],
      ),
    );
    expect(r.ok).toBe(false);
  });

  it('no primeiro login o convite é aceito e dá acesso ao clube', async () => {
    const userId = await newAuthUser('NOVA.ANALISTA@teste.local');
    const before = await asUser(
      db,
      userId,
      async (tx) => (await tx.query(`select * from public.seasons`)).rows.length,
    );
    expect(before).toBe(0);

    const accepted = await asUserCommitted(db, userId, async (tx) => {
      await tx.query(`select app.ensure_profile()`);
      return (await tx.query<{ n: number }>(`select app.accept_invites() as n`)).rows[0]!.n;
    });
    expect(accepted).toBe(1);

    const after = await asUser(
      db,
      userId,
      async (tx) => (await tx.query(`select * from public.seasons`)).rows.length,
    );
    expect(after).toBeGreaterThan(0);
    const profile = await db.query(`select 1 from public.profiles where id = $1`, [userId]);
    expect(profile.rows).toHaveLength(1);
  });

  it('convite de um e-mail não é aceito por outra conta', async () => {
    await asUserCommitted(db, club.users.admin, (tx) =>
      tx.query(
        `insert into public.memberships (tenant_id, invited_email, role) values ($1, 'alvo@teste.local', 'diretor')`,
        [club.tenantId],
      ),
    );
    const intruder = await newAuthUser('intruso@teste.local');
    const n = await asUserCommitted(
      db,
      intruder,
      async (tx) => (await tx.query<{ n: number }>(`select app.accept_invites() as n`)).rows[0]!.n,
    );
    expect(n).toBe(0);
  });

  it('visitante sem login não executa as funções de convite', async () => {
    const r = await db.query<{ ok: boolean }>(
      `select has_function_privilege('anon', 'app.accept_invites()', 'execute') as ok`,
    );
    expect(r.rows[0]!.ok).toBe(false);
  });
});
