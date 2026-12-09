/**
 * Seed do tenant "Clube Demo" (Fase 1, tarefa 36). Todos os dados são sintéticos e o tenant
 * tem is_demo = true, o que faz a interface mostrar a faixa "Demonstração".
 * Recusa rodar em qualquer clube que não seja de demonstração (princípio 1).
 */
export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export const DEMO_SLUG = 'clube-demo';

const FIRST_NAMES = [
  'Arthur',
  'Bernardo',
  'Caio',
  'Davi',
  'Enzo',
  'Felipe',
  'Gael',
  'Heitor',
  'Isaac',
  'João',
  'Kauã',
  'Lucas',
  'Miguel',
  'Nicolas',
  'Otávio',
  'Pedro',
  'Rafael',
  'Samuel',
  'Theo',
  'Vicente',
] as const;
const POSITIONS = ['GOL', 'LD', 'ZAG', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'CA'] as const;

/** Primeiro id retornado por um INSERT ... RETURNING id. */
function idOf(result: { rows: { id: string }[] }): string {
  const id = result.rows[0]?.id;
  if (!id) throw new Error('INSERT não retornou id');
  return id;
}

export class NotDemoTenantError extends Error {
  constructor(slug: string) {
    super(`O seed de demonstração só roda em clube com is_demo = true (recebido: ${slug}).`);
  }
}

export async function seedDemo(db: Queryable, slug = DEMO_SLUG): Promise<{ tenantId: string }> {
  const existing = await db.query<{ id: string; is_demo: boolean }>(
    `select id, is_demo from public.tenants where slug = $1`,
    [slug],
  );
  let tenantId = existing.rows[0]?.id;
  if (existing.rows[0] && !existing.rows[0].is_demo) throw new NotDemoTenantError(slug);

  if (!tenantId) {
    const created = await db.query<{ id: string }>(
      `insert into public.tenants (slug, name, short_name, is_demo) values ($1, 'Clube Demo', 'Demo', true) returning id`,
      [slug],
    );
    tenantId = idOf(created);
  }

  const already = await db.query<{ n: number }>(
    `select count(*)::int as n from public.athletes where tenant_id = $1`,
    [tenantId],
  );
  if ((already.rows[0]?.n ?? 0) > 0) return { tenantId };

  await db.query(
    `insert into public.tenant_sports (tenant_id, sport_id) values ($1, 'football') on conflict do nothing`,
    [tenantId],
  );
  const season = await db.query<{ id: string }>(
    `insert into public.seasons (tenant_id, name, starts_on, ends_on, is_current)
     values ($1, 'Temporada Demo', '2027-01-01', '2027-12-31', true) returning id`,
    [tenantId],
  );
  const category = await db.query<{ id: string }>(
    `insert into public.categories (tenant_id, sport_id, name, birth_year_min, birth_year_max)
     values ($1, 'football', 'Sub-15', 2012, 2013) returning id`,
    [tenantId],
  );
  const competition = await db.query<{ id: string }>(
    `insert into public.competitions (tenant_id, season_id, category_id, name, organizer)
     values ($1, $2, $3, 'Copa Demo Sub-15', 'Organização fictícia') returning id`,
    [tenantId, idOf(season), idOf(category)],
  );
  const opponents: string[] = [];
  for (const name of ['Esporte Demo', 'Atlético Exemplo', 'União Fictícia']) {
    const r = await db.query<{ id: string }>(
      `insert into public.opponents (tenant_id, name, city) values ($1, $2, 'Cidade Demo') returning id`,
      [tenantId, name],
    );
    opponents.push(idOf(r));
  }
  const venue = await db.query<{ id: string }>(
    `insert into public.venues (tenant_id, name, city, pitch_length_m, pitch_width_m, surface)
     values ($1, 'Campo Demo', 'Cidade Demo', 100, 64, 'grama natural') returning id`,
    [tenantId],
  );
  for (const [i, opponent] of opponents.entries()) {
    await db.query(
      `insert into public.calendar_events (tenant_id, type, title, starts_at, venue_id, opponent_id, competition_id, category_id)
       values ($1, 'jogo', $2, $3, $4, $5, $6, $7)`,
      [
        tenantId,
        `Demo x adversário ${i + 1}`,
        `2027-03-${String(7 + i * 7).padStart(2, '0')}T15:00:00-03:00`,
        idOf(venue),
        opponent,
        idOf(competition),
        idOf(category),
      ],
    );
  }
  await db.query(
    `insert into public.staff_members (tenant_id, name, function) values
     ($1, 'Treinador Demo', 'Treinador'), ($1, 'Analista Demo', 'Analista de desempenho')`,
    [tenantId],
  );

  const squad = await db.query<{ id: string }>(
    `insert into public.squads (tenant_id, season_id, category_id, competition_id, name)
     values ($1, $2, $3, $4, 'Sub-15 Demo') returning id`,
    [tenantId, idOf(season), idOf(category), idOf(competition)],
  );
  for (const [i, first] of FIRST_NAMES.entries()) {
    const athlete = await db.query<{ id: string }>(
      `insert into public.athletes (tenant_id, full_name, display_name, primary_position, dominant_foot, privacy_public_name)
       values ($1, $2, $3, $4, $5, 'apelido') returning id`,
      [
        tenantId,
        `${first} Demo`,
        first,
        POSITIONS[i % POSITIONS.length],
        i % 4 === 0 ? 'esquerdo' : 'direito',
      ],
    );
    const id = idOf(athlete);
    await db.query(
      `insert into public.athlete_private (id, tenant_id, birth_date) values ($1, $2, $3)`,
      [id, tenantId, `${2012 + (i % 2)}-${String((i % 12) + 1).padStart(2, '0')}-15`],
    );
    // 3 atletas ficam com consentimento pendente, para a demo mostrar o alerta
    if (i >= 3) {
      await db.query(
        `insert into public.consents (tenant_id, athlete_id, scope, granted, method, terms_version)
         values ($1, $2, 'cadastro', true, 'termo_digitalizado', 'demo')`,
        [tenantId, id],
      );
    }
    await db.query(
      `insert into public.squad_entries (tenant_id, squad_id, athlete_id, shirt_number) values ($1, $2, $3, $4)`,
      [tenantId, idOf(squad), id, i + 1],
    );
  }
  return { tenantId };
}
