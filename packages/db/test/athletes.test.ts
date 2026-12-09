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

/** Regras de LGPD de docs/adr/0012-lgpd-menores.md, verificadas no banco. */
let db: PGlite;
let club: SeededTenant;
let other: SeededTenant;

beforeAll(async () => {
  db = await createTestDb();
  club = await seedTenant(db, 'clube');
  other = await seedTenant(db, 'outro');
});

async function newAthlete(fullName: string, extra: Record<string, unknown> = {}) {
  const id = uuid();
  const cols = ['id', 'tenant_id', 'full_name', ...Object.keys(extra)];
  const params = [id, club.tenantId, fullName, ...Object.values(extra)];
  await db.query(
    `insert into public.athletes (${cols.join(',')}) values (${params.map((_, i) => `$${i + 1}`).join(',')})`,
    params,
  );
  return id;
}

describe('visão pública do atleta', () => {
  it('observador não lê a tabela de atletas, só a visão pública', async () => {
    const result = await asUser(db, club.users.observador, async (tx) => ({
      table: (await tx.query(`select * from public.athletes`)).rows.length,
      view: (await tx.query(`select * from public.athletes_public`)).rows.length,
    }));
    expect(result.table).toBe(0);
    expect(result.view).toBeGreaterThan(0);
  });

  it('aplica o modo de nome: completo, apelido, iniciais e oculto', async () => {
    const ids = {
      completo: await newAthlete('Bruno Almeida Costa', { privacy_public_name: 'completo' }),
      apelido: await newAthlete('Caio Ferreira', {
        display_name: 'Caioba',
        privacy_public_name: 'apelido',
      }),
      iniciais: await newAthlete('Diego de Souza Lima', { privacy_public_name: 'iniciais' }),
      oculto: await newAthlete('Eduardo Nunes', { privacy_public_name: 'oculto' }),
    };
    const rows = await asUser(db, club.users.observador, async (tx) => {
      const r = await tx.query<{ id: string; public_name: string }>(
        `select id, public_name from public.athletes_public`,
      );
      return new Map(r.rows.map((x) => [x.id, x.public_name]));
    });
    expect(rows.get(ids.completo)).toBe('Bruno Almeida Costa');
    expect(rows.get(ids.apelido)).toBe('Caioba');
    expect(rows.get(ids.iniciais)).toBe('D. S. L.');
    expect(rows.has(ids.oculto)).toBe(false);
    expect([...rows.values()].join(' ')).not.toContain('Eduardo');
  });

  it('foto pública só com opção ligada E consentimento de imagem pública', async () => {
    const id = await newAthlete('Felipe Rocha', {
      photo_url: 'https://exemplo.invalid/f.jpg',
      privacy_public_photo: true,
      privacy_public_name: 'completo',
    });
    const photo = () =>
      asUser(db, club.users.observador, async (tx) => {
        const r = await tx.query<{ photo_url: string | null }>(
          `select photo_url from public.athletes_public where id = $1`,
          [id],
        );
        return r.rows[0]?.photo_url;
      });
    expect(await photo()).toBeNull();
    await db.query(
      `insert into public.consents (tenant_id, athlete_id, scope, granted, method, terms_version)
       values ($1, $2, 'imagem_publica', true, 'termo_digitalizado', 'v1')`,
      [club.tenantId, id],
    );
    expect(await photo()).toBe('https://exemplo.invalid/f.jpg');
  });

  it('outro clube não vê atletas pela visão pública', async () => {
    const n = await asUser(db, other.users.admin, async (tx) => {
      const r = await tx.query(`select 1 from public.athletes_public where tenant_id = $1`, [
        club.tenantId,
      ]);
      return r.rows.length;
    });
    expect(n).toBe(0);
  });
});

describe('dados pessoais', () => {
  it('nascimento e responsáveis: admin e treinador leem, auxiliar e analista não', async () => {
    for (const [role, expected] of [
      ['admin', true],
      ['treinador', true],
      ['auxiliar', false],
      ['analista', false],
      ['diretor', false],
    ] as const) {
      const seen = await asUser(db, club.users[role], async (tx) => ({
        birth: (await tx.query(`select birth_date from public.athlete_private`)).rows.length > 0,
        guardians: (await tx.query(`select * from public.guardians`)).rows.length > 0,
      }));
      expect(seen, role).toEqual({ birth: expected, guardians: expected });
    }
  });
});

describe('consentimento', () => {
  it('vale o registro mais recente; revogar tira o consentimento na hora', async () => {
    const id = await newAthlete('Gabriel Teixeira');
    const has = async () =>
      (await db.query<{ ok: boolean }>(`select app.has_consent($1, 'cadastro') as ok`, [id]))
        .rows[0]!.ok;
    expect(await has()).toBe(false);
    const c = await db.query<{ id: string }>(
      `insert into public.consents (tenant_id, athlete_id, scope, granted, method, terms_version)
       values ($1, $2, 'cadastro', true, 'link_digital', 'v1') returning id`,
      [club.tenantId, id],
    );
    expect(await has()).toBe(true);
    await asUserCommitted(db, club.users.admin, (tx) =>
      tx.query(`update public.consents set revoked_at = now() where id = $1`, [c.rows[0]!.id]),
    );
    expect(await has()).toBe(false);
  });

  it('consentimento gravado não é reescrito nem apagado', async () => {
    const outcome = await asUser(db, club.users.admin, async (tx) => ({
      rewrite: await tryQuery(
        tx,
        `update public.consents set scope = 'ia_visao' where tenant_id = $1`,
        [club.tenantId],
      ),
      remove: await tryQuery(tx, `delete from public.consents where tenant_id = $1`, [
        club.tenantId,
      ]),
    }));
    expect(outcome.rewrite.ok).toBe(false);
    expect(outcome.remove.ok).toBe(false);
  });

  it('só o admin registra consentimento', async () => {
    const r = await asUser(db, club.users.treinador, (tx) =>
      tryQuery(
        tx,
        `insert into public.consents (tenant_id, athlete_id, scope, granted, method, terms_version)
         values ($1, $2, 'cadastro', true, 'link_digital', 'v1')`,
        [club.tenantId, club.rows.athletes],
      ),
    );
    expect(r.ok).toBe(false);
  });
});

describe('elenco vivo', () => {
  it('o mesmo atleta pode estar em dois elencos e sair de um sem perder o histórico', async () => {
    const athlete = await newAthlete('Henrique Barros');
    const squad2 = uuid();
    await db.query(
      `insert into public.squads (id, tenant_id, season_id, category_id, name) values ($1, $2, $3, $4, 'Amistosos')`,
      [squad2, club.tenantId, club.rows.seasons, club.rows.categories],
    );
    // o auxiliar técnico monta elencos (athletes.squad.manage)
    await asUserCommitted(db, club.users.auxiliar, (tx) =>
      tx.query(
        `insert into public.squad_entries (tenant_id, squad_id, athlete_id, shirt_number)
         values ($1, $2, $3, 7), ($1, $4, $3, 9)`,
        [club.tenantId, club.rows.squads, athlete, squad2],
      ),
    );
    await db.query(
      `update public.squad_entries set left_on = current_date where squad_id = $1 and athlete_id = $2`,
      [squad2, athlete],
    );
    const r = await db.query<{ squad_id: string; left_on: string | null }>(
      `select squad_id, left_on from public.squad_entries where athlete_id = $1`,
      [athlete],
    );
    expect(r.rows).toHaveLength(2);
    expect(r.rows.filter((x) => x.left_on === null)).toHaveLength(1);
  });

  it('não permite dois atletas ativos com o mesmo número no elenco', async () => {
    const a1 = await newAthlete('Igor Matos');
    await expect(
      db.query(
        `insert into public.squad_entries (tenant_id, squad_id, athlete_id, shirt_number) values ($1, $2, $3, 10)`,
        [club.tenantId, club.rows.squads, a1],
      ),
    ).rejects.toThrow(/duplicate key|unique/i);
  });
});

describe('log de acesso', () => {
  it('abrir um perfil gera registro com o autor; outro clube não consegue registrar', async () => {
    await asUserCommitted(db, club.users.treinador, (tx) =>
      tx.query(`select app.log_athlete_access($1, 'view')`, [club.rows.athletes]),
    );
    const r = await db.query<{ user_id: string }>(
      `select user_id from public.access_logs where athlete_id = $1 and user_id is not null`,
      [club.rows.athletes],
    );
    expect(r.rows.map((x) => x.user_id)).toContain(club.users.treinador);

    const denied = await asUser(db, other.users.admin, (tx) =>
      tryQuery(tx, `select app.log_athlete_access($1, 'view')`, [club.rows.athletes]),
    );
    expect(denied.ok).toBe(false);
  });

  it('diretor lê os logs de acesso; analista não', async () => {
    const seen = async (role: 'diretor' | 'analista') =>
      asUser(
        db,
        club.users[role],
        async (tx) => (await tx.query(`select * from public.access_logs`)).rows.length,
      );
    expect(await seen('diretor')).toBeGreaterThan(0);
    expect(await seen('analista')).toBe(0);
  });
});

describe('exclusão a pedido (anonimização)', () => {
  it('só o admin anonimiza', async () => {
    const r = await asUser(db, club.users.treinador, (tx) =>
      tryQuery(tx, `select app.anonymize_athlete($1)`, [club.rows.athletes]),
    );
    expect(r.ok).toBe(false);
  });

  it('não sobra nenhum dado pessoal no banco, nem na auditoria', async () => {
    const name = 'Joaquim Pereira Sintético';
    const email = 'responsavel.joaquim@teste.local';
    const athlete = await newAthlete(name, {
      display_name: 'Quinzinho',
      photo_url: 'https://exemplo.invalid/j.jpg',
      characteristics: 'canhoto, rápido',
    });
    await asUserCommitted(db, club.users.admin, async (tx) => {
      await tx.query(
        `insert into public.athlete_private (id, tenant_id, birth_date) values ($1, $2, '2012-02-02')`,
        [athlete, club.tenantId],
      );
      const g = await tx.query<{ id: string }>(
        `insert into public.guardians (tenant_id, full_name, email) values ($1, 'Maria Responsável Sintética', $2) returning id`,
        [club.tenantId, email],
      );
      await tx.query(
        `insert into public.guardian_links (tenant_id, athlete_id, guardian_id, relationship) values ($1, $2, $3, 'mãe')`,
        [club.tenantId, athlete, g.rows[0]!.id],
      );
      await tx.query(
        `insert into public.consents (tenant_id, athlete_id, guardian_id, scope, granted, method, terms_version, document_url)
         values ($1, $2, $3, 'cadastro', true, 'termo_digitalizado', 'v1', 'https://exemplo.invalid/termo.pdf')`,
        [club.tenantId, athlete, g.rows[0]!.id],
      );
    });

    await asUserCommitted(db, club.users.admin, (tx) =>
      tx.query(`select app.anonymize_athlete($1)`, [athlete]),
    );
    const a = await db.query<Record<string, unknown>>(
      `select * from public.athletes where id = $1`,
      [athlete],
    );
    expect(a.rows[0]).toMatchObject({
      full_name: 'Atleta removido',
      display_name: null,
      photo_url: null,
      characteristics: null,
      status: 'removido',
    });
    expect(
      (await db.query(`select 1 from public.athlete_private where id = $1`, [athlete])).rows,
    ).toHaveLength(0);

    // varre o banco inteiro procurando qualquer resto dos dados pessoais
    const dump = await db.query<{ t: string }>(`
      select string_agg(x::text, ' ') as t from (
        select to_jsonb(a) as x from public.athletes a
        union all select to_jsonb(g) from public.guardians g
        union all select to_jsonb(c) from public.consents c
        union all select to_jsonb(l) from public.audit_log l
        union all select to_jsonb(p) from public.athlete_private p
      ) s`);
    const text = dump.rows[0]!.t;
    for (const secret of [
      name,
      'Quinzinho',
      email,
      'Maria Responsável',
      'canhoto',
      'j.jpg',
      'termo.pdf',
      '2012-02-02',
    ]) {
      expect(text, `ainda contém "${secret}"`).not.toContain(secret);
    }
  });
});
