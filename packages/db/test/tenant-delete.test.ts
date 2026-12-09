import { describe, expect, it } from 'vitest';
import { createTestDb, seedTenant } from '../src/testing';

describe('apagar clube', () => {
  it('apaga o clube com todos os dados, sem quebrar a auditoria', async () => {
    const db = await createTestDb();
    const club = await seedTenant(db, 'apagar');
    const other = await seedTenant(db, 'fica');
    await db.query(`delete from public.tenants where id = $1`, [club.tenantId]);
    const left = await db.query<{ n: number }>(
      `select (select count(*) from public.athletes where tenant_id = $1)
            + (select count(*) from public.audit_log where tenant_id = $1) as n`,
      [club.tenantId],
    );
    expect(Number(left.rows[0]!.n)).toBe(0);
    const kept = await db.query(`select 1 from public.athletes where tenant_id = $1`, [
      other.tenantId,
    ]);
    expect(kept.rows.length).toBeGreaterThan(0);
  });
});
