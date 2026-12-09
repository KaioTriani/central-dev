import { can } from '@central/permissions';
import { Badge, EmptyState, Panel, Stat } from '@central/ui';
import Link from 'next/link';
import { loadClub } from '@/lib/club/load';
import { createSupabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Início' };

const dateFmt = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Fortaleza',
});

export default async function ClubHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { club, role } = await loadClub(slug);
  const supabase = await createSupabaseServer();

  const [{ data: upcoming }, { data: season }, athletes, consent] = await Promise.all([
    supabase
      .from('calendar_events')
      .select('id, type, title, starts_at, opponents(name)')
      .eq('tenant_id', club.id)
      .gte('starts_at', new Date().toISOString())
      .order('starts_at')
      .limit(5),
    supabase
      .from('seasons')
      .select('name')
      .eq('tenant_id', club.id)
      .eq('is_current', true)
      .maybeSingle(),
    can(role, 'athletes.sport.view')
      ? supabase
          .from('athletes')
          .select('id', { count: 'exact', head: true })
          .eq('tenant_id', club.id)
          .eq('status', 'ativo')
      : Promise.resolve({ count: null }),
    can(role, 'athletes.sport.view')
      ? supabase
          .from('athlete_consent_status')
          .select('athlete_id', { count: 'exact', head: true })
          .eq('tenant_id', club.id)
          .eq('cadastro', false)
      : Promise.resolve({ count: null }),
  ]);

  const nothingYet = !season && (upcoming ?? []).length === 0 && !athletes.count;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">
            {season ? `Temporada ${season.name}` : 'Nenhuma temporada ativa'}
          </p>
          <h1 className="font-display text-3xl font-semibold">Início</h1>
        </div>
      </header>

      {nothingYet && (
        <EmptyState
          title="Vamos montar o clube"
          action={
            can(role, 'catalog.seasons.edit') ? (
              <Link
                href={`/${slug}/competicoes`}
                className="text-accent underline underline-offset-4"
              >
                Cadastrar temporada e categoria
              </Link>
            ) : undefined
          }
        >
          Comece pela temporada e pela categoria; depois cadastre competições, adversários e o
          elenco. Os números aparecem aqui a partir do primeiro jogo registrado.
        </EmptyState>
      )}

      <div className="grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-4">
        {[
          <Stat key="a" label="Atletas ativos" value={athletes.count ?? null} />,
          <Stat
            key="c"
            label="Consentimento pendente"
            value={consent.count ?? null}
            hint={consent.count ? 'não podem ser escalados' : undefined}
          />,
          <Stat key="j" label="Jogos registrados" value={null} hint="disponível na Fase 2" />,
          <Stat key="p" label="Próximos compromissos" value={(upcoming ?? []).length || null} />,
        ].map((stat, i) => (
          <div key={i} className="bg-surface p-4">
            {stat}
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel
          title="Próximos compromissos"
          actions={
            <Link href={`/${slug}/calendario`} className="text-sm text-accent">
              Calendário
            </Link>
          }
        >
          {(upcoming ?? []).length === 0 ? (
            <p className="text-sm text-muted">Nada agendado.</p>
          ) : (
            <ul className="flex flex-col">
              {(upcoming ?? []).map((e) => {
                const opponent = Array.isArray(e.opponents) ? e.opponents[0] : e.opponents;
                return (
                  <li
                    key={e.id}
                    className="flex items-center justify-between gap-3 border-b border-line/60 py-3 last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {opponent?.name ? `x ${opponent.name}` : e.title}
                      </p>
                      <p className="text-sm text-muted">{dateFmt.format(new Date(e.starts_at))}</p>
                    </div>
                    <Badge tone={e.type === 'jogo' ? 'accent' : 'neutral'}>{e.type}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Alertas">
          {consent.count ? (
            <p className="text-sm">
              <Badge tone="warning">LGPD</Badge> {consent.count} atleta(s) sem consentimento de
              cadastro do responsável.{' '}
              <Link href={`/${slug}/elenco`} className="text-accent underline underline-offset-4">
                Ver elenco
              </Link>
            </p>
          ) : (
            <p className="text-sm text-muted">Nenhum alerta.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
