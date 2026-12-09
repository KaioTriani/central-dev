import { can } from '@central/permissions';
import { DataTable, EmptyState, Panel } from '@central/ui';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/page-header';
import { loadClub } from '@/lib/club/load';
import { createSupabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Auditoria' };

const TABLES: Record<string, string> = {
  tenants: 'Dados do clube',
  memberships: 'Membros',
  tenant_sports: 'Modalidades',
  seasons: 'Temporadas',
  categories: 'Categorias',
  competitions: 'Competições',
  opponents: 'Adversários',
  venues: 'Locais',
  staff_members: 'Comissão técnica',
  calendar_events: 'Calendário',
  athletes: 'Atletas',
  athlete_private: 'Dados pessoais de atleta',
  guardians: 'Responsáveis',
  guardian_links: 'Vínculo com responsável',
  consents: 'Consentimentos',
  consent_requests: 'Links de consentimento',
  squads: 'Elencos',
  squad_entries: 'Entradas em elenco',
  data_subject_requests: 'Pedidos do titular',
  invites: 'Convites',
};
const OPS: Record<string, string> = { INSERT: 'criou', UPDATE: 'alterou', DELETE: 'apagou' };
const ACCESS: Record<string, string> = {
  view: 'viu o perfil',
  view_personal: 'viu dados pessoais',
  export: 'exportou',
  update: 'alterou',
};
const LIMIT = 100;
const fmt = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'medium',
    timeZone: 'America/Fortaleza',
  });

interface AuditRow {
  id: number;
  table_name: string;
  row_id: string | null;
  action: string;
  actor_user_id: string | null;
  at: string;
}
interface AccessRow {
  id: number;
  user_id: string | null;
  athlete_id: string | null;
  action: string;
  at: string;
  athletes: { full_name: string; status: string } | null;
}

export default async function AuditPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ver?: string }>;
}) {
  const { slug } = await params;
  const { ver } = await searchParams;
  const { club, role } = await loadClub(slug);
  if (!can(role, 'club.audit.view')) notFound();
  const tab = ver === 'alteracoes' ? 'alteracoes' : 'acessos';
  const supabase = await createSupabaseServer();

  const [{ data: access }, { data: changes }] = await Promise.all([
    tab === 'acessos'
      ? supabase
          .from('access_logs')
          .select('id, user_id, athlete_id, action, at, athletes(full_name, status)')
          .eq('tenant_id', club.id)
          .order('at', { ascending: false })
          .limit(LIMIT)
      : Promise.resolve({ data: null }),
    tab === 'alteracoes'
      ? supabase
          .from('audit_log')
          .select('id, table_name, row_id, action, actor_user_id, at')
          .eq('tenant_id', club.id)
          .order('at', { ascending: false })
          .limit(LIMIT)
      : Promise.resolve({ data: null }),
  ]);
  const accessRows = (access ?? []) as unknown as AccessRow[];
  const changeRows = (changes ?? []) as AuditRow[];

  const userIds = [
    ...new Set(
      [...accessRows.map((r) => r.user_id), ...changeRows.map((r) => r.actor_user_id)].filter(
        Boolean,
      ),
    ),
  ] as string[];
  const { data: people } = userIds.length
    ? await supabase.from('profiles').select('id, name, email').in('id', userIds)
    : { data: [] };
  const who = new Map(
    (people ?? []).map((p) => [p.id as string, (p.name as string) || (p.email as string)]),
  );
  const person = (id: string | null) =>
    id ? (who.get(id) ?? 'ex-membro') : 'sistema ou responsável por link';

  const tabClass = (active: boolean) =>
    `inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold uppercase tracking-[0.06em] ${
      active ? 'border-accent text-text' : 'border-transparent text-muted hover:text-text'
    }`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Clube" title="Auditoria">
        <Link href={`/${slug}/clube`} className="text-sm text-muted underline underline-offset-4">
          Voltar ao clube
        </Link>
      </PageHeader>
      <p className="max-w-prose text-sm text-muted">
        Registros automáticos e permanentes. Ninguém do clube consegue apagar ou editar estas
        linhas. Mostrando os {LIMIT} mais recentes.
      </p>
      <nav aria-label="Tipo de registro" className="flex gap-2 border-b border-line">
        <Link
          href={`/${slug}/clube/auditoria`}
          className={tabClass(tab === 'acessos')}
          aria-current={tab === 'acessos' ? 'page' : undefined}
        >
          Acessos a dados de atletas
        </Link>
        <Link
          href={`/${slug}/clube/auditoria?ver=alteracoes`}
          className={tabClass(tab === 'alteracoes')}
          aria-current={tab === 'alteracoes' ? 'page' : undefined}
        >
          Alterações
        </Link>
      </nav>

      {tab === 'acessos' ? (
        <Panel title="Acessos">
          <DataTable
            caption="Acessos a dados de atletas"
            rows={accessRows}
            rowKey={(r) => String(r.id)}
            empty={<EmptyState title="Nenhum acesso registrado ainda." />}
            columns={[
              { key: 'at', header: 'Quando', render: (r) => fmt(r.at) },
              { key: 'who', header: 'Quem', render: (r) => person(r.user_id) },
              { key: 'what', header: 'Ação', render: (r) => ACCESS[r.action] ?? r.action },
              {
                key: 'athlete',
                header: 'Atleta',
                render: (r) =>
                  !r.athletes ? (
                    'n/d'
                  ) : r.athletes.status === 'removido' ? (
                    'Atleta removido'
                  ) : (
                    <Link
                      href={`/${slug}/elenco/${r.athlete_id}`}
                      className="underline-offset-4 hover:underline"
                    >
                      {r.athletes.full_name}
                    </Link>
                  ),
              },
            ]}
          />
        </Panel>
      ) : (
        <Panel title="Alterações">
          <DataTable
            caption="Alterações de dados do clube"
            rows={changeRows}
            rowKey={(r) => String(r.id)}
            empty={<EmptyState title="Nenhuma alteração registrada ainda." />}
            columns={[
              { key: 'at', header: 'Quando', render: (r) => fmt(r.at) },
              { key: 'who', header: 'Quem', render: (r) => person(r.actor_user_id) },
              { key: 'op', header: 'Ação', render: (r) => OPS[r.action] ?? r.action },
              { key: 'table', header: 'Onde', render: (r) => TABLES[r.table_name] ?? r.table_name },
            ]}
          />
        </Panel>
      )}
    </div>
  );
}
