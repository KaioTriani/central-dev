-- RLS das tabelas de plataforma. Sem política = sem acesso.

alter table public.tenants enable row level security;
alter table public.tenants force row level security;
alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.memberships enable row level security;
alter table public.memberships force row level security;
alter table public.platform_admins enable row level security;
alter table public.platform_admins force row level security;
alter table public.subscriptions enable row level security;
alter table public.subscriptions force row level security;
alter table public.tenant_sports enable row level security;
alter table public.tenant_sports force row level security;
alter table public.audit_log enable row level security;
alter table public.audit_log force row level security;
alter table public.plans enable row level security;
alter table public.plans force row level security;
alter table public.sports enable row level security;
alter table public.sports force row level security;

-- Catálogos globais: leitura para qualquer usuário logado.
create policy plans_read on public.plans for select to authenticated using (true);
create policy sports_read on public.sports for select to authenticated using (true);

-- Clube: membros leem; só admin edita (club.settings.edit). Criar clube é do super-admin (servidor).
create policy tenants_read on public.tenants for select to authenticated
  using (app.is_member(id));
create policy tenants_update on public.tenants for update to authenticated
  using (app.can(id, 'club.settings.edit'))
  with check (app.can(id, 'club.settings.edit'));

-- Perfil: cada um vê e edita o próprio; vê também colegas de clube.
create policy profiles_read on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1 from public.memberships mine
      join public.memberships theirs on theirs.tenant_id = mine.tenant_id
      where mine.user_id = auth.uid() and mine.status = 'ativo' and theirs.user_id = profiles.id
    )
  );
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Membros: o próprio vínculo é sempre visível (para aceitar convite e trocar de clube);
-- membros ativos veem os colegas; só admin gerencia (club.members.manage).
create policy memberships_read on public.memberships for select to authenticated
  using (user_id = auth.uid() or app.is_member(tenant_id));
create policy memberships_insert on public.memberships for insert to authenticated
  with check (app.can(tenant_id, 'club.members.manage'));
create policy memberships_update on public.memberships for update to authenticated
  using (app.can(tenant_id, 'club.members.manage'))
  with check (app.can(tenant_id, 'club.members.manage'));
create policy memberships_delete on public.memberships for delete to authenticated
  using (app.can(tenant_id, 'club.members.manage'));

-- platform_admins: nenhuma política para authenticated (só service_role, que ignora RLS).

create policy subscriptions_read on public.subscriptions for select to authenticated
  using (app.can(tenant_id, 'club.settings.edit'));

create policy tenant_sports_read on public.tenant_sports for select to authenticated
  using (app.is_member(tenant_id));
create policy tenant_sports_write on public.tenant_sports for insert to authenticated
  with check (app.can(tenant_id, 'club.settings.edit'));
create policy tenant_sports_delete on public.tenant_sports for delete to authenticated
  using (app.can(tenant_id, 'club.settings.edit'));

create policy audit_read on public.audit_log for select to authenticated
  using (app.can(tenant_id, 'club.audit.view'));
