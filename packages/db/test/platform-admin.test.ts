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
let superAdmin: string;

beforeAll(async () => {
  db = await createTestDb();
  club = await seedTenant(db, 'clube');
  superAdmin = uuid();
  await db.query(`insert into auth.users (id, email) values ($1, 'super@teste.local')`, [
    superAdmin,
  ]);
  await db.query(`insert into public.platform_admins (user_id) values ($1)`, [superAdmin]);
});

const countAthletes = `select count(*)::int as n from public.athletes where tenant_id = $1`;

describe('super-admin', () => {
  it('sem acesso de suporte, super-admin não vê nada do clube', async () => {
    const n = await asUser(db, superAdmin, async (tx) => {
      const r = await tx.query<{ n: number }>(countAthletes, [club.tenantId]);
      return r.rows[0]!.n;
    });
    expect(n).toBe(0);
  });

  it('lista clubes e usuários; quem não é super-admin é barrado', async () => {
    const list = await asUser(db, superAdmin, (tx) =>
      tx.query(`select * from public.admin_list_tenants()`),
    );
    expect(list.rows.length).toBeGreaterThan(0);
    const denied = await asUser(db, club.users.admin, (tx) =>
      tryQuery(tx, `select * from public.admin_list_tenants()`),
    );
    expect(denied.ok).toBe(false);
    const users = await asUser(db, club.users.admin, (tx) =>
      tryQuery(tx, `select * from public.admin_list_users()`),
    );
    expect(users.ok).toBe(false);
  });

  it('acesso de suporte exige motivo', async () => {
    const r = await asUser(db, superAdmin, (tx) =>
      tryQuery(tx, `select public.start_support_access($1, 'curto')`, [club.tenantId]),
    );
    expect(r.ok).toBe(false);
  });

  it('com acesso de suporte: lê como diretor, não escreve, e fica no log do clube', async () => {
    const r = await asUser(db, superAdmin, async (tx) => {
      await tx.query(
        `select public.start_support_access($1, 'Kaio pediu ajuda com o calendário')`,
        [club.tenantId],
      );
      const athletes = await tx.query<{ n: number }>(countAthletes, [club.tenantId]);
      const personal = await tx.query<{ n: number }>(
        `select count(*)::int as n from public.athlete_private where tenant_id = $1`,
        [club.tenantId],
      );
      const write = await tryQuery(
        tx,
        `insert into public.opponents (tenant_id, name) values ($1, 'X')`,
        [club.tenantId],
      );
      const logged = await tx.query<{ n: number }>(
        `select count(*)::int as n from public.audit_log where tenant_id = $1 and table_name = 'support_grants'
           and actor_user_id = $2`,
        [club.tenantId, superAdmin],
      );
      return {
        athletes: athletes.rows[0]!.n,
        personal: personal.rows[0]!.n,
        write: write.ok,
        logged: logged.rows[0]!.n,
      };
    });
    expect(r.athletes).toBeGreaterThan(0);
    expect(r.personal).toBe(0); // diretor não vê dados pessoais
    expect(r.write).toBe(false);
    expect(r.logged).toBeGreaterThan(0);
  });

  it('acesso vencido não vale mais', async () => {
    const n = await asUserCommitted(db, superAdmin, async (tx) => {
      await tx.query(`select public.start_support_access($1, 'teste de expiração do acesso')`, [
        club.tenantId,
      ]);
      await tx.exec('reset role');
      await tx.query(
        `update public.support_grants set created_at = now() - interval '61 minutes', expires_at = now() - interval '1 minute'
         where admin_user_id = $1`,
        [superAdmin],
      );
      await tx.exec('set local role authenticated');
      const r = await tx.query<{ n: number }>(countAthletes, [club.tenantId]);
      return r.rows[0]!.n;
    });
    expect(n).toBe(0);
  });

  it('acesso de suporte não pode durar mais de 60 minutos nem ter perfil admin', async () => {
    const r = await db.transaction(async (tx) => {
      const long = await tryQuery(
        tx,
        `insert into public.support_grants (tenant_id, admin_user_id, reason, expires_at)
         values ($1, $2, 'motivo suficiente aqui', now() + interval '3 hours')`,
        [club.tenantId, superAdmin],
      );
      const admin = await tryQuery(
        tx,
        `insert into public.support_grants (tenant_id, admin_user_id, reason, role)
         values ($1, $2, 'motivo suficiente aqui', 'admin')`,
        [club.tenantId, superAdmin],
      );
      return { long: long.ok, admin: admin.ok };
    });
    expect(r).toEqual({ long: false, admin: false });
  });

  it('cria clube vazio com convite de admin', async () => {
    const id = await asUserCommitted(db, superAdmin, async (tx) => {
      const r = await tx.query<{ id: string }>(
        `select public.admin_create_tenant('clube-novo', 'Clube Novo', false, 'Admin@Novo.Local') as id`,
      );
      return r.rows[0]!.id;
    });
    const inv = await db.query<{ invited_email: string; role: string; status: string }>(
      `select invited_email, role, status from public.memberships where tenant_id = $1`,
      [id],
    );
    expect(inv.rows).toEqual([
      { invited_email: 'admin@novo.local', role: 'admin', status: 'convidado' },
    ]);
    const athletes = await db.query(`select 1 from public.athletes where tenant_id = $1`, [id]);
    expect(athletes.rows).toHaveLength(0);
  });
});
