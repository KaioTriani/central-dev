import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  asUser,
  createTestDb,
  seedTenant,
  tenantTables,
  tryQuery,
  uuid,
  type SeededTenant,
} from '../src/testing';

/**
 * Princípio 7: cada clube só vê os próprios dados, garantido no banco.
 * Para TODA tabela com tenant_id, um admin do clube A tenta ler, criar, alterar e apagar
 * dados do clube B. Tabela nova entra no teste automaticamente.
 */
let db: PGlite;
let a: SeededTenant;
let b: SeededTenant;
let tables: string[];

beforeAll(async () => {
  db = await createTestDb();
  a = await seedTenant(db, 'a');
  b = await seedTenant(db, 'b');
  tables = await tenantTables(db);
});

describe('isolamento entre clubes', () => {
  it('toda tabela com tenant_id tem RLS ligado e forçado', async () => {
    const result = await db.query<{ relname: string; rls: boolean; forced: boolean }>(
      `select relname, relrowsecurity as rls, relforcerowsecurity as forced
       from pg_class where relnamespace = 'public'::regnamespace and relname = any($1)`,
      [tables],
    );
    const unprotected = result.rows.filter((r) => !r.rls || !r.forced).map((r) => r.relname);
    expect(unprotected).toEqual([]);
    expect(result.rows).toHaveLength(tables.length);
  });

  it('o seed de teste cobre todas as tabelas de clube', async () => {
    expect(tables.length).toBeGreaterThan(5);
    const missing = tables.filter((t) => !(t in b.rows));
    expect(missing, 'crie uma linha desta tabela em seedTenant()').toEqual([]);
  });

  it('admin de A não lê nenhuma linha de B, em nenhuma tabela', async () => {
    const leaks: string[] = [];
    await asUser(db, a.users.admin, async (tx) => {
      for (const table of tables) {
        const r = await tx.query<{ n: number }>(
          `select count(*)::int as n from public.${table} where tenant_id = $1`,
          [b.tenantId],
        );
        if (r.rows[0]!.n !== 0) leaks.push(table);
      }
    });
    expect(leaks).toEqual([]);
  });

  it('admin de A lê as próprias linhas (o teste acima não passa por acaso)', async () => {
    await asUser(db, a.users.admin, async (tx) => {
      for (const table of tables.filter((t) => t !== 'audit_log')) {
        const r = await tx.query<{ n: number }>(
          `select count(*)::int as n from public.${table} where tenant_id = $1`,
          [a.tenantId],
        );
        expect(r.rows[0]!.n, table).toBeGreaterThan(0);
      }
    });
  });

  it('admin de A não cria linhas no clube B', async () => {
    for (const table of tables) {
      // copia uma linha real de B (todas as referências válidas) e troca só o id
      const source = await db.query<{ row: Record<string, unknown> }>(
        `select to_jsonb(t) as row from public.${table} t where tenant_id = $1 limit 1`,
        [b.tenantId],
      );
      const row = { ...source.rows[0]!.row };
      const identity = await db.query(
        `select 1 from information_schema.columns
         where table_schema = 'public' and table_name = $1 and column_name = 'id' and is_identity = 'YES'`,
        [table],
      );
      if (identity.rows.length > 0) delete row.id;
      // athlete_private usa o id do atleta como chave: mantém o de B (o RLS é checado antes da chave única)
      else if (table !== 'athlete_private') row.id = uuid();
      if ('user_id' in row && table === 'memberships') row.user_id = a.users.admin;

      const cols = Object.keys(row).join(', ');
      const outcome = await asUser(db, a.users.admin, (tx) =>
        tryQuery(
          tx,
          `insert into public.${table} (${cols}) select ${cols} from jsonb_populate_record(null::public.${table}, $1)`,
          [row],
        ),
      );
      expect(outcome.ok, `${table}: insert em outro clube deveria falhar`).toBe(false);
      const error = outcome.ok ? null : outcome;
      expect(error?.code, `${table}: ${error?.message}`).toBe('42501');
    }
  });

  it('admin de A não altera nem apaga linhas de B', async () => {
    for (const table of tables) {
      const changed = await asUser(db, a.users.admin, async (tx) => {
        let affected = 0;
        for (const sql of [
          `update public.${table} set tenant_id = tenant_id where tenant_id = $1`,
          `delete from public.${table} where tenant_id = $1`,
        ]) {
          const r = await tryQuery(tx, sql, [b.tenantId]);
          // sem privilégio de UPDATE/DELETE (42501) também é bloqueio
          if (r.ok) affected += r.affected;
          else expect(r.code, r.message).toBe('42501');
        }
        return affected;
      });
      expect(changed, table).toBe(0);
    }
  });

  it('usuário sem login não lê nada', async () => {
    let outcome: Awaited<ReturnType<typeof tryQuery>> | undefined;
    await db.transaction(async (tx) => {
      await tx.exec('set local role anon');
      outcome = await tryQuery(tx, `select * from public.tenants`);
      await tx.exec('reset role');
    });
    expect(outcome?.ok).toBe(false);
    expect(outcome && !outcome.ok && outcome.code).toBe('42501');
  });

  it('visitante sem login não tem privilégio em nenhuma tabela ou visão', async () => {
    const r = await db.query<{ relname: string }>(`
      select c.relname from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v')
        and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('anon', c.oid, 'insert')
          or has_table_privilege('anon', c.oid, 'update') or has_table_privilege('anon', c.oid, 'delete'))`);
    expect(r.rows.map((x) => x.relname)).toEqual([]);
  });

  it('usuário logado não escreve direto em auditoria, logs e planos', async () => {
    const r = await db.query<{ relname: string }>(`
      select c.relname from pg_class c
      where c.relnamespace = 'public'::regnamespace
        and c.relname in ('audit_log', 'access_logs', 'plans', 'sports', 'subscriptions', 'platform_admins')
        and (has_table_privilege('authenticated', c.oid, 'insert')
          or has_table_privilege('authenticated', c.oid, 'update')
          or has_table_privilege('authenticated', c.oid, 'delete'))`);
    expect(r.rows.map((x) => x.relname)).toEqual([]);
  });

  it('membro suspenso perde o acesso', async () => {
    await db.query(`update public.memberships set status = 'suspenso' where user_id = $1`, [
      a.users.observador,
    ]);
    const n = await asUser(db, a.users.observador, async (tx) => {
      const r = await tx.query<{ n: number }>(`select count(*)::int as n from public.seasons`);
      return r.rows[0]!.n;
    });
    expect(n).toBe(0);
    await db.query(`update public.memberships set status = 'ativo' where user_id = $1`, [
      a.users.observador,
    ]);
  });
});
