import type { PGlite, Transaction } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  asUser,
  asUserCommitted,
  createTestDb,
  seedTenant,
  tryQuery,
  type SeededTenant,
} from '../src/testing';

let db: PGlite;
let club: SeededTenant;
let other: SeededTenant;
let guardianId: string;

beforeAll(async () => {
  db = await createTestDb();
  club = await seedTenant(db, 'clube');
  other = await seedTenant(db, 'outro');
  const g = await db.query<{ guardian_id: string }>(
    `select guardian_id from public.guardian_links where athlete_id = $1`,
    [club.rows.athletes],
  );
  guardianId = g.rows[0]!.guardian_id;
});

/** Executa como visitante sem login (papel anon), como a página pública do link. */
async function asAnon<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec('set local role anon');
    const result = await fn(tx);
    await tx.exec('reset role');
    return result;
  });
}

const createSql = `select public.create_consent_request($1, $2, $3::public.consent_scope[], 'v1') as token`;

async function newToken(scopes = '{cadastro,imagem_publica}'): Promise<string> {
  return asUserCommitted(db, club.users.admin, async (tx) => {
    const r = await tx.query<{ token: string }>(createSql, [
      club.rows.athletes,
      guardianId,
      scopes,
    ]);
    return r.rows[0]!.token;
  });
}

describe('consentimento por link', () => {
  it('guarda só o hash do token', async () => {
    const token = await newToken();
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    const stored = await db.query(`select 1 from public.consent_requests where token_hash = $1`, [
      token,
    ]);
    expect(stored.rows).toHaveLength(0);
  });

  it('visitante sem login vê o pedido e responde; vira consentimento por link', async () => {
    const token = await newToken();
    const info = await asAnon(async (tx) => {
      const r = await tx.query<{ info: { status: string; scopes: string[] } }>(
        `select public.consent_request_info($1) as info`,
        [token],
      );
      return r.rows[0]!.info;
    });
    expect(info.status).toBe('aberto');
    expect(info.scopes.sort()).toEqual(['cadastro', 'imagem_publica']);

    const n = await asAnon(async (tx) => {
      const r = await tx.query<{ n: number }>(
        `select public.submit_consent_request($1, '{cadastro}'::public.consent_scope[]) as n`,
        [token],
      );
      return r.rows[0]!.n;
    });
    expect(n).toBe(2);

    const saved = await db.query<{ scope: string; granted: boolean; method: string }>(
      `select scope, granted, method from public.consents
       where athlete_id = $1 and method = 'link_digital' order by created_at desc, scope limit 2`,
      [club.rows.athletes],
    );
    expect(saved.rows).toEqual(
      expect.arrayContaining([
        { scope: 'cadastro', granted: true, method: 'link_digital' },
        { scope: 'imagem_publica', granted: false, method: 'link_digital' },
      ]),
    );
  });

  it('o mesmo link não serve duas vezes', async () => {
    const token = await newToken('{video_analise}');
    await asAnon((tx) => tx.query(`select public.submit_consent_request($1, '{}')`, [token]));
    const again = await db.transaction(async (tx) => {
      await tx.exec('set local role anon');
      return tryQuery(tx, `select public.submit_consent_request($1, '{}')`, [token]);
    });
    expect(again.ok).toBe(false);
  });

  it('gerar um link novo cancela o anterior', async () => {
    const first = await newToken();
    await newToken();
    const info = await asAnon(async (tx) => {
      const r = await tx.query<{ info: { status: string } }>(
        `select public.consent_request_info($1) as info`,
        [first],
      );
      return r.rows[0]!.info;
    });
    expect(info.status).toBe('invalido');
  });

  it('token desconhecido não revela nada', async () => {
    const info = await asAnon(async (tx) => {
      const r = await tx.query<{ info: Record<string, unknown> }>(
        `select public.consent_request_info('x') as info`,
      );
      return r.rows[0]!.info;
    });
    expect(info).toEqual({ status: 'invalido' });
  });

  it('quem não gerencia consentimento não gera link', async () => {
    for (const role of ['auxiliar', 'observador', 'analista'] as const) {
      const r = await asUser(db, club.users[role], (tx) =>
        tryQuery(tx, createSql, [club.rows.athletes, guardianId, '{cadastro}']),
      );
      expect(r.ok, role).toBe(false);
    }
  });

  it('admin de outro clube não gera link para atleta alheio', async () => {
    const r = await asUser(db, other.users.admin, (tx) =>
      tryQuery(tx, createSql, [club.rows.athletes, guardianId, '{cadastro}']),
    );
    expect(r.ok).toBe(false);
  });

  it('visitante não lê a tabela de pedidos', async () => {
    const r = await db.transaction(async (tx) => {
      await tx.exec('set local role anon');
      return tryQuery(tx, `select * from public.consent_requests`);
    });
    expect(r.ok).toBe(false);
  });
});
