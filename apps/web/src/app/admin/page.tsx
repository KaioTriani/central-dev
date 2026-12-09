import { ROLE_LABELS, isRole } from '@central/domain';
import { Badge, DataTable, EmptyState, Field, Panel } from '@central/ui';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ActionForm } from '@/components/forms/action-form';
import { createTenant, startSupport } from '@/lib/admin/actions';
import { createSupabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Painel da plataforma' };

interface TenantRow {
  id: string;
  slug: string;
  name: string;
  is_demo: boolean;
  status: string;
  members: number;
  pending_invites: number;
  athletes: number;
}
interface UserRow {
  user_id: string;
  email: string;
  name: string | null;
  last_sign_in_at: string | null;
  platform_admin: boolean;
  clubs: { club: string; role: string; status: string }[];
}

const fmt = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'America/Fortaleza',
      })
    : 'nunca';

export default async function AdminPage() {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?voltar=/admin');
  const { data: isAdmin } = await supabase.rpc('is_platform_admin');
  if (isAdmin !== true) notFound();
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== 'aal2') {
    redirect(
      aal?.nextLevel === 'aal2'
        ? '/entrar/verificar?voltar=/admin'
        : '/conta/seguranca?obrigatorio=1&voltar=/admin',
    );
  }

  const [{ data: tenants }, { data: users }] = await Promise.all([
    supabase.rpc('admin_list_tenants'),
    supabase.rpc('admin_list_users'),
  ]);
  const tenantRows = (tenants ?? []) as TenantRow[];
  const userRows = (users ?? []) as UserRow[];

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Central · {user.email}</p>
          <h1 className="font-display text-3xl font-semibold">Painel da plataforma</h1>
        </div>
        <Link href="/clubes" className="text-sm text-muted underline underline-offset-4">
          Seus clubes
        </Link>
      </header>
      <p className="max-w-prose text-sm text-muted">
        Este painel mostra clubes e contas, nunca dados de atletas. Para ajudar um clube, abra um
        acesso de suporte: só leitura, 60 minutos, com motivo, e registrado na auditoria do próprio
        clube.
      </p>

      <Panel title={`Clubes (${tenantRows.length})`}>
        <DataTable
          caption="Clubes"
          rows={tenantRows}
          rowKey={(r) => r.id}
          empty={<EmptyState title="Nenhum clube." />}
          columns={[
            {
              key: 'name',
              header: 'Clube',
              render: (r) => (
                <span>
                  {r.name} <span className="text-muted">/{r.slug}</span>{' '}
                  {r.is_demo && <Badge tone="demo">Demo</Badge>}
                  {r.status !== 'ativo' && <Badge tone="danger">{r.status}</Badge>}
                </span>
              ),
            },
            { key: 'members', header: 'Membros', align: 'right', render: (r) => String(r.members) },
            {
              key: 'inv',
              header: 'Convites',
              align: 'right',
              hideOnMobile: true,
              render: (r) => String(r.pending_invites),
            },
            {
              key: 'ath',
              header: 'Atletas',
              align: 'right',
              hideOnMobile: true,
              render: (r) => String(r.athletes),
            },
            {
              key: 'support',
              header: 'Suporte',
              render: (r) => (
                <details>
                  <summary className="cursor-pointer text-sm text-accent">Abrir acesso</summary>
                  <div className="pt-3">
                    <ActionForm
                      action={startSupport.bind(null, r.id, r.slug)}
                      submitLabel="Entrar como suporte"
                    >
                      <Field
                        label="Motivo *"
                        name="reason"
                        required
                        minLength={10}
                        hint="Ex.: clube pediu ajuda com o calendário"
                      />
                    </ActionForm>
                  </div>
                </details>
              ),
            },
          ]}
        />
      </Panel>

      <Panel title="Criar clube">
        <ActionForm action={createTenant} submitLabel="Criar clube">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Nome *" name="name" required />
            <Field
              label="Endereço *"
              name="slug"
              required
              hint="Ex.: meu-clube (vira /meu-clube)"
            />
            <Field
              label="E-mail do admin"
              name="admin_email"
              type="email"
              hint="Recebe acesso de admin ao entrar"
            />
          </div>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" name="is_demo" className="size-5 accent-[var(--c-accent)]" />
            Clube de demonstração (dados sintéticos, faixa de aviso)
          </label>
        </ActionForm>
      </Panel>

      <Panel title={`Contas (${userRows.length})`}>
        <DataTable
          caption="Contas"
          rows={userRows}
          rowKey={(r) => r.user_id}
          empty={<EmptyState title="Nenhuma conta." />}
          columns={[
            {
              key: 'email',
              header: 'Conta',
              render: (r) => (
                <span>
                  {r.name ?? r.email}
                  <span className="block text-muted">{r.email}</span>
                </span>
              ),
            },
            {
              key: 'clubs',
              header: 'Clubes',
              render: (r) =>
                r.platform_admin ? (
                  <Badge tone="accent">Super-admin</Badge>
                ) : r.clubs.length === 0 ? (
                  <span className="text-muted">nenhum</span>
                ) : (
                  r.clubs
                    .map(
                      (c) =>
                        `${c.club} (${isRole(c.role) ? ROLE_LABELS[c.role] : c.role}${c.status === 'ativo' ? '' : `, ${c.status}`})`,
                    )
                    .join(', ')
                ),
            },
            {
              key: 'last',
              header: 'Último acesso',
              hideOnMobile: true,
              render: (r) => fmt(r.last_sign_in_at),
            },
          ]}
        />
      </Panel>
    </main>
  );
}
