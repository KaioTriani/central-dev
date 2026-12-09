import { ROLES, ROLE_LABELS, isRole } from '@central/domain';
import { can } from '@central/permissions';
import { Badge, DataTable, Panel } from '@central/ui';
import { notFound } from 'next/navigation';
import { appUrl } from '@/lib/env';
import { loadClub } from '@/lib/club/load';
import { createSupabaseServer } from '@/lib/supabase/server';
import { changeRole, removeMember } from './actions';
import { InviteForm } from './invite-form';

export const metadata = { title: 'Membros' };

interface Row {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  role: string;
  status: string;
}

export default async function MembersPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { club, role, userId } = await loadClub(slug);
  if (!can(role, 'club.members.manage')) notFound();

  const supabase = await createSupabaseServer();
  const { data } = await supabase
    .from('memberships')
    .select('id, user_id, invited_email, role, status, profiles:user_id(name, email)')
    .eq('tenant_id', club.id)
    .order('created_at');

  const rows: Row[] = (data ?? []).map((m) => {
    const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
    return {
      id: m.id,
      userId: m.user_id,
      name: p?.name ?? 'Convite pendente',
      email: p?.email ?? m.invited_email ?? '',
      role: m.role,
      status: m.status,
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="eyebrow">Clube</p>
        <h1 className="font-display text-3xl font-semibold">Membros</h1>
      </header>

      <Panel title="Convidar">
        <InviteForm slug={slug} loginUrl={`${appUrl()}/entrar`} />
      </Panel>

      <Panel title={`Pessoas com acesso (${rows.length})`}>
        <DataTable<Row>
          caption="Membros do clube"
          rows={rows}
          rowKey={(r) => r.id}
          columns={[
            {
              key: 'nome',
              header: 'Nome',
              render: (r) => (
                <div className="min-w-0">
                  <p className="truncate font-medium">{r.name}</p>
                  <p className="truncate text-xs text-muted">{r.email}</p>
                </div>
              ),
            },
            {
              key: 'perfil',
              header: 'Perfil',
              render: (r) =>
                r.userId === userId ? (
                  ROLE_LABELS[isRole(r.role) ? r.role : 'observador']
                ) : (
                  <form action={changeRole.bind(null, slug, r.id)} className="flex gap-2">
                    <select
                      name="perfil"
                      defaultValue={r.role}
                      aria-label={`Perfil de ${r.name}`}
                      className="min-h-11 rounded-[4px] border border-line bg-surface-2 px-2 text-sm"
                    >
                      {ROLES.map((x) => (
                        <option key={x} value={x}>
                          {ROLE_LABELS[x]}
                        </option>
                      ))}
                    </select>
                    <button type="submit" className="text-sm text-accent">
                      Salvar
                    </button>
                  </form>
                ),
            },
            {
              key: 'status',
              header: 'Situação',
              hideOnMobile: true,
              render: (r) => (
                <Badge
                  tone={
                    r.status === 'ativo'
                      ? 'success'
                      : r.status === 'convidado'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {r.status}
                </Badge>
              ),
            },
            {
              key: 'acoes',
              header: '',
              align: 'right',
              render: (r) =>
                r.userId === userId ? (
                  <span className="text-xs text-muted">você</span>
                ) : (
                  <form action={removeMember.bind(null, slug, r.id)}>
                    <button type="submit" className="min-h-11 text-sm text-danger">
                      Remover
                    </button>
                  </form>
                ),
            },
          ]}
        />
      </Panel>
    </div>
  );
}
