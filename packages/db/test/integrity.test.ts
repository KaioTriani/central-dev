import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, createTestDb, seedTenant, type SeededTenant } from '../src/testing';

let db: PGlite;
let a: SeededTenant;
let b: SeededTenant;

beforeAll(async () => {
  db = await createTestDb();
  a = await seedTenant(db, 'a');
  b = await seedTenant(db, 'b');
});

describe('integridade entre clubes', () => {
  it('rejeita referência a entidade de outro clube, mesmo pelo servidor', async () => {
    await expect(
      db.query(
        `insert into public.calendar_events (tenant_id, type, title, starts_at, opponent_id)
         values ($1, 'jogo', 'x', now(), $2)`,
        [a.tenantId, b.rows.opponents],
      ),
    ).rejects.toThrow(/outro clube/);
  });

  it('aceita referência ao próprio clube', async () => {
    await asUser(db, a.users.treinador, async (tx) => {
      await tx.query(
        `insert into public.calendar_events (tenant_id, type, title, starts_at, opponent_id)
         values ($1, 'jogo', 'Amistoso', now(), $2)`,
        [a.tenantId, a.rows.opponents],
      );
    });
  });

  it('grava auditoria com o autor da alteração', async () => {
    const actor = await asUser(db, a.users.admin, async (tx) => {
      await tx.query(`update public.seasons set name = '2027 (editada)' where id = $1`, [
        a.rows.seasons,
      ]);
      const r = await tx.query<{ actor_user_id: string }>(
        `select actor_user_id from public.audit_log
         where table_name = 'seasons' and row_id = $1 and action = 'UPDATE'`,
        [a.rows.seasons],
      );
      return r.rows[0]?.actor_user_id;
    });
    expect(actor).toBe(a.users.admin);
  });
});
