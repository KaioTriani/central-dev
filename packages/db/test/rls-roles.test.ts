import type { PGlite } from '@electric-sql/pglite';
import { ROLES } from '@central/domain';
import { ACTIONS, can, rolesAllowed, type Action } from '@central/permissions';
import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, createTestDb, seedTenant, type SeededTenant } from '../src/testing';

/**
 * O banco aplica a mesma matriz de docs/permissoes.md.
 * Para cada ação com tabela já criada, cada perfil tenta a operação e o resultado
 * precisa bater com can() de packages/permissions.
 */
let db: PGlite;
let club: SeededTenant;

beforeAll(async () => {
  db = await createTestDb();
  club = await seedTenant(db, 'clube');
});

type Probe = (tx: Parameters<Parameters<typeof asUser>[2]>[0], s: SeededTenant) => Promise<boolean>;

const insertProbe =
  (table: string, values: Record<string, unknown>): Probe =>
  async (tx, s) => {
    const cols = ['tenant_id', ...Object.keys(values)];
    const params = [s.tenantId, ...Object.values(values)];
    try {
      await tx.query(
        `insert into public.${table} (${cols.join(',')}) values (${params.map((_, i) => `$${i + 1}`).join(',')})`,
        params,
      );
      return true;
    } catch (e) {
      if ((e as { code?: string }).code === '42501') return false;
      throw e;
    }
  };

const selectProbe =
  (table: string): Probe =>
  async (tx, s) => {
    const r = await tx.query<{ n: number }>(
      `select count(*)::int as n from public.${table} where tenant_id = $1`,
      [s.tenantId],
    );
    return r.rows[0]!.n > 0;
  };

const PROBES: Partial<Record<Action, Probe>> = {
  'club.settings.edit': async (tx, s) => {
    const r = await tx.query(`update public.tenants set short_name = 'X' where id = $1`, [
      s.tenantId,
    ]);
    return (r.affectedRows ?? 0) > 0;
  },
  'club.members.manage': insertProbe('memberships', {
    invited_email: 'novo@teste.local',
    role: 'observador',
  }),
  'club.audit.view': selectProbe('audit_log'),
  'catalog.seasons.view': selectProbe('seasons'),
  'catalog.seasons.edit': insertProbe('categories', { sport_id: 'football', name: 'Sub-13' }),
  'catalog.opponents.view': selectProbe('opponents'),
  'catalog.opponents.edit': insertProbe('opponents', { name: 'Novo adversário' }),
  'catalog.calendar.view': selectProbe('calendar_events'),
  'catalog.calendar.edit': insertProbe('calendar_events', {
    type: 'treino',
    title: 'Treino',
    starts_at: '2027-02-01T10:00:00Z',
  }),
  'catalog.staff.view': selectProbe('staff_members'),
  'catalog.staff.edit': insertProbe('staff_members', { name: 'Nova pessoa', function: 'Auxiliar' }),
  'athletes.public.view': selectProbe('athletes_public'),
  'athletes.sport.view': selectProbe('athletes'),
  'athletes.personal.view': selectProbe('athlete_private'),
  'athletes.edit': insertProbe('athletes', { full_name: 'Atleta Sintético Novo' }),
  'athletes.consent.manage': async (tx, s) =>
    insertProbe('consents', {
      athlete_id: s.rows.athletes,
      scope: 'imagem_interna',
      granted: true,
      method: 'termo_digitalizado',
      terms_version: 'teste-1',
    })(tx, s),
  'athletes.squad.manage': async (tx, s) =>
    insertProbe('squads', {
      season_id: s.rows.seasons,
      category_id: s.rows.categories,
      name: 'Outro elenco',
    })(tx, s),
  'athletes.erasure.handle': selectProbe('data_subject_requests'),
};

describe('banco aplica a matriz de permissões', () => {
  it('app.role_grants é igual à matriz (rode gen:grants se falhar)', async () => {
    const r = await db.query<{ action: string; role: string }>(
      `select action, role::text from app.role_grants order by action, role`,
    );
    const fromDb = r.rows.map((x) => `${x.action}:${x.role}`).sort();
    const fromMatrix = ACTIONS.flatMap((a) => rolesAllowed(a).map((role) => `${a}:${role}`)).sort();
    expect(fromDb).toEqual(fromMatrix);
  });

  for (const [action, probe] of Object.entries(PROBES) as [Action, Probe][]) {
    for (const role of ROLES) {
      const expected = can(role, action);
      it(`${role} ${expected ? 'pode' : 'não pode'} ${action} no banco`, async () => {
        const allowed = await asUser(db, club.users[role], (tx) => probe(tx, club));
        expect(allowed).toBe(expected);
      });
    }
  }
});
