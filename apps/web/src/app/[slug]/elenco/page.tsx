import { positionLabel } from '@central/domain';
import { can } from '@central/permissions';
import { Badge, DataTable, EmptyState, Field, Panel } from '@central/ui';
import Link from 'next/link';
import { ActionForm, SelectField } from '@/components/forms/action-form';
import { PageHeader } from '@/components/page-header';
import { createSquad } from '@/lib/athletes/actions';
import { loadClub } from '@/lib/club/load';
import { createSupabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Elenco' };

interface AthleteRow {
  id: string;
  full_name: string;
  display_name: string | null;
  primary_position: string | null;
  status: string;
  squad_entries: {
    shirt_number: number | null;
    left_on: string | null;
    squads: { name: string } | null;
  }[];
}

export default async function SquadPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { club, role } = await loadClub(slug);
  const supabase = await createSupabaseServer();
  const linkClass =
    'inline-flex min-h-11 items-center bg-accent px-4 text-sm font-semibold uppercase tracking-[0.06em] text-on-accent hover:bg-accent-strong';

  // Observador: só o nome público, sem perfil esportivo.
  if (!can(role, 'athletes.sport.view')) {
    const { data } = await supabase
      .from('athletes_public')
      .select('id, public_name, primary_position')
      .eq('tenant_id', club.id)
      .order('public_name');
    const rows = (data ?? []) as {
      id: string;
      public_name: string;
      primary_position: string | null;
    }[];
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Elenco" title="Atletas" />
        <Panel title={`Atletas (${rows.length})`}>
          <DataTable
            caption="Atletas"
            rows={rows}
            rowKey={(r) => r.id}
            empty={<EmptyState title="Nenhum atleta visível." />}
            columns={[
              { key: 'nome', header: 'Nome público', render: (r) => r.public_name },
              { key: 'pos', header: 'Posição', render: (r) => positionLabel(r.primary_position) },
            ]}
          />
        </Panel>
      </div>
    );
  }

  const [
    { data: athletes },
    { data: consent },
    { data: squads },
    { data: seasons },
    { data: categories },
  ] = await Promise.all([
    supabase
      .from('athletes')
      .select(
        'id, full_name, display_name, primary_position, status, squad_entries(shirt_number, left_on, squads(name))',
      )
      .eq('tenant_id', club.id)
      .neq('status', 'removido')
      .order('full_name'),
    supabase.from('athlete_consent_status').select('athlete_id, cadastro').eq('tenant_id', club.id),
    supabase
      .from('squads')
      .select('id, name, seasons(name), categories(name)')
      .eq('tenant_id', club.id)
      .order('name'),
    supabase
      .from('seasons')
      .select('id, name')
      .eq('tenant_id', club.id)
      .order('starts_on', { ascending: false }),
    supabase.from('categories').select('id, name').eq('tenant_id', club.id).order('name'),
  ]);

  const rows = (athletes ?? []) as unknown as AthleteRow[];
  const hasConsent = new Map(
    (consent ?? []).map((c) => [c.athlete_id as string, c.cadastro as boolean]),
  );
  const pending = rows.filter((r) => !hasConsent.get(r.id)).length;
  const activeSquads = (r: AthleteRow) =>
    r.squad_entries
      .filter((e) => !e.left_on)
      .map((e) => `${e.squads?.name ?? ''}${e.shirt_number !== null ? ` #${e.shirt_number}` : ''}`)
      .join(', ');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Elenco" title="Atletas">
        {can(role, 'athletes.edit') && (
          <Link href={`/${slug}/elenco/novo`} className={linkClass}>
            Cadastrar atleta
          </Link>
        )}
      </PageHeader>

      {pending > 0 && (
        <p role="note" className="border-l-2 border-warning bg-surface px-4 py-3 text-sm">
          {pending === 1 ? '1 atleta está' : `${pending} atletas estão`} sem consentimento de
          cadastro do responsável. Registre no perfil de cada um.
        </p>
      )}

      <Panel title={`Atletas (${rows.length})`}>
        <DataTable
          caption="Atletas do clube"
          rows={rows}
          rowKey={(r) => r.id}
          empty={
            <EmptyState title="Nenhum atleta cadastrado.">
              O elenco começa vazio. Cadastre cada atleta com o responsável legal.
            </EmptyState>
          }
          columns={[
            {
              key: 'nome',
              header: 'Atleta',
              render: (r) => (
                <Link
                  href={`/${slug}/elenco/${r.id}`}
                  className="font-medium text-text underline-offset-4 hover:underline"
                >
                  {r.full_name}
                  {r.display_name ? <span className="text-muted"> ({r.display_name})</span> : null}
                </Link>
              ),
            },
            { key: 'pos', header: 'Posição', render: (r) => positionLabel(r.primary_position) },
            { key: 'elenco', header: 'Elenco', render: activeSquads, hideOnMobile: true },
            {
              key: 'consent',
              header: 'Consentimento',
              hideOnMobile: true,
              render: (r) =>
                hasConsent.get(r.id) ? (
                  <Badge tone="success">Ok</Badge>
                ) : (
                  <Badge tone="warning">Pendente</Badge>
                ),
            },
          ]}
        />
      </Panel>

      <Panel title={`Elencos por temporada (${(squads ?? []).length})`}>
        <div className="flex flex-col gap-6">
          {(squads ?? []).length === 0 ? (
            <EmptyState title="Nenhum elenco montado.">
              Um elenco junta atletas de uma categoria numa temporada, com número de camisa.
            </EmptyState>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {(squads ?? []).map((s) => {
                const season = s.seasons as unknown as { name: string } | null;
                const category = s.categories as unknown as { name: string } | null;
                return (
                  <li key={s.id as string} className="py-2 text-sm">
                    <span className="font-medium">{s.name as string}</span>
                    <span className="text-muted">
                      {' '}
                      · {season?.name} · {category?.name}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {can(role, 'athletes.squad.manage') &&
            ((seasons ?? []).length && (categories ?? []).length ? (
              <details className="border-t border-line pt-4">
                <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.06em] text-accent">
                  Montar elenco
                </summary>
                <div className="pt-4">
                  <ActionForm action={createSquad.bind(null, slug)} submitLabel="Criar elenco">
                    <div className="grid gap-4 md:grid-cols-3">
                      <Field label="Nome *" name="name" required hint="Ex.: Sub-15 2027" />
                      <SelectField
                        label="Temporada"
                        name="season_id"
                        required
                        placeholder="Escolha"
                        options={(seasons ?? []).map((s) => ({
                          value: s.id as string,
                          label: s.name as string,
                        }))}
                      />
                      <SelectField
                        label="Categoria"
                        name="category_id"
                        required
                        placeholder="Escolha"
                        options={(categories ?? []).map((c) => ({
                          value: c.id as string,
                          label: c.name as string,
                        }))}
                      />
                    </div>
                  </ActionForm>
                </div>
              </details>
            ) : (
              <p className="text-sm text-muted">
                Para montar um elenco, cadastre antes uma temporada e uma categoria em{' '}
                <Link
                  href={`/${slug}/competicoes`}
                  className="text-accent underline underline-offset-4"
                >
                  Competições
                </Link>
                .
              </p>
            ))}
        </div>
      </Panel>
    </div>
  );
}
