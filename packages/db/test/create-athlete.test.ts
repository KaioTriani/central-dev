import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, createTestDb, seedTenant, tryQuery, type SeededTenant } from '../src/testing';

let db: PGlite;
let club: SeededTenant;
beforeAll(async () => {
  db = await createTestDb();
  club = await seedTenant(db, 'clube');
});

const sql = `select public.create_athlete($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) as id`;

function args(tenant: string, guardian = 'Responsável Sintético'): unknown[] {
  return [
    tenant,
    'Novo Atleta Sintético',
    'Novinho',
    '2012-04-04',
    'MC',
    'direito',
    guardian,
    'resp@teste.local',
    null,
    'pai',
  ];
}

describe('create_athlete', () => {
  it('treinador cadastra atleta, nascimento e responsável juntos', async () => {
    const r = await asUser(db, club.users.treinador, async (tx) => {
      const out = await tx.query<{ id: string }>(sql, args(club.tenantId));
      const id = out.rows[0]!.id;
      const counts = await tx.query<{ p: number; g: number }>(
        `select (select count(*)::int from public.athlete_private where id = $1) as p,
                (select count(*)::int from public.guardian_links where athlete_id = $1) as g`,
        [id],
      );
      return counts.rows[0];
    });
    expect(r).toEqual({ p: 1, g: 1 });
  });

  it('menor de idade sem responsável é recusado e nada fica gravado', async () => {
    const r = await asUser(db, club.users.admin, async (tx) => {
      const res = await tryQuery(tx, sql, args(club.tenantId, ''));
      const found = await tx.query(
        `select 1 from public.athletes where full_name = 'Novo Atleta Sintético'`,
      );
      return { res, found: found.rows.length };
    });
    expect(r.res.ok).toBe(false);
    expect(r.found).toBe(0);
  });

  it('auxiliar não cadastra atleta', async () => {
    const r = await asUser(db, club.users.auxiliar, (tx) => tryQuery(tx, sql, args(club.tenantId)));
    expect(r.ok).toBe(false);
  });
});
