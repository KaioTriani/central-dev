import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { NotDemoTenantError, seedDemo } from '../src/seed-demo';
import { createTestDb } from '../src/testing';

let db: PGlite;
beforeAll(async () => {
  db = await createTestDb();
});

const count = async (table: string, slug: string) =>
  (
    await db.query<{ n: number }>(
      `select count(*)::int as n from public.${table} x join public.tenants t on t.id = x.tenant_id where t.slug = $1`,
      [slug],
    )
  ).rows[0]!.n;

describe('clube VF4', () => {
  it('existe e nasce vazio: nenhum atleta, elenco, competição ou evento', async () => {
    const t = await db.query<{ is_demo: boolean; name: string }>(
      `select is_demo, name from public.tenants where slug = 'vf4'`,
    );
    expect(t.rows[0]).toEqual({ is_demo: false, name: 'VF4 Futebol Clube' });
    for (const table of [
      'athletes',
      'squads',
      'competitions',
      'seasons',
      'opponents',
      'calendar_events',
      'memberships',
    ]) {
      expect(await count(table, 'vf4'), table).toBe(0);
    }
  });
});

describe('seed do Clube Demo', () => {
  it('recusa rodar no clube VF4', async () => {
    await expect(seedDemo(db, 'vf4')).rejects.toBeInstanceOf(NotDemoTenantError);
    expect(await count('athletes', 'vf4')).toBe(0);
  });

  it('cria o Clube Demo marcado como demonstração, com dados sintéticos', async () => {
    await seedDemo(db);
    const t = await db.query<{ is_demo: boolean }>(
      `select is_demo from public.tenants where slug = 'clube-demo'`,
    );
    expect(t.rows[0]!.is_demo).toBe(true);
    expect(await count('athletes', 'clube-demo')).toBe(20);
    const names = await db.query<{ full_name: string }>(
      `select full_name from public.athletes a join public.tenants t on t.id = a.tenant_id where t.slug = 'clube-demo'`,
    );
    expect(names.rows.every((r) => r.full_name.endsWith(' Demo'))).toBe(true);
  });

  it('rodar de novo não duplica', async () => {
    await seedDemo(db);
    expect(await count('athletes', 'clube-demo')).toBe(20);
  });
});
