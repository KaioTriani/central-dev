-- Painel super-admin (plano da Fase 1, tarefa 34).
-- Super-admin NÃO vê dados dos clubes por padrão. Para dar suporte, abre um acesso temporário
-- com motivo, que expira em 60 minutos, tem perfil de leitura (diretor) e fica no log do clube.

create function app.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid())
$$;
grant execute on function app.is_platform_admin() to authenticated;

create table public.support_grants (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  admin_user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null default 'diretor' check (role <> 'admin'),
  reason text not null check (length(trim(reason)) >= 10),
  expires_at timestamptz not null default now() + interval '60 minutes',
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at <= created_at + interval '60 minutes')
);
create index support_grants_active on public.support_grants(tenant_id, admin_user_id, expires_at);

create trigger support_grants_touch before update on public.support_grants
  for each row execute function app.touch_updated_at();
create trigger support_grants_audit after insert or update or delete on public.support_grants
  for each row execute function app.audit();

alter table public.support_grants enable row level security;
alter table public.support_grants force row level security;
grant select on public.support_grants to authenticated;
create policy support_grants_read on public.support_grants for select to authenticated
  using (app.can(tenant_id, 'club.audit.view') or admin_user_id = auth.uid());
grant all on public.support_grants to service_role;

-- Acesso de suporte ativo do usuário atual no clube t.
create function app.support_role(t uuid) returns public.member_role
language sql stable security definer set search_path = '' as $$
  select s.role from public.support_grants s
  where s.tenant_id = t and s.admin_user_id = auth.uid()
    and s.revoked_at is null and s.expires_at > now()
    and exists (select 1 from public.platform_admins p where p.user_id = auth.uid())
  order by s.created_at desc limit 1
$$;

-- As três funções de permissão passam a considerar o acesso de suporte.
create or replace function app.is_member(t uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.tenant_id = t and m.user_id = auth.uid() and m.status = 'ativo'
  ) or app.support_role(t) is not null
$$;

create or replace function app.has_role(t uuid, roles public.member_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.tenant_id = t and m.user_id = auth.uid() and m.status = 'ativo'
      and m.role = any(roles)
  ) or coalesce(app.support_role(t) = any(roles), false)
$$;

create or replace function app.can(t uuid, act text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.memberships m
    join app.role_grants g on g.role = m.role and g.action = act
    where m.tenant_id = t and m.user_id = auth.uid() and m.status = 'ativo'
  ) or exists (
    select 1 from app.role_grants g where g.role = app.support_role(t) and g.action = act
  )
$$;

-- ---------------------------------------------------------------------------
-- Funções do painel. Todas exigem super-admin.

create function app.require_platform_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.is_platform_admin() then
    raise exception 'somente super-admin' using errcode = '42501';
  end if;
end $$;

create function public.is_platform_admin() returns boolean
language sql stable security invoker set search_path = '' as $$ select app.is_platform_admin() $$;

create function public.admin_list_tenants()
returns table (
  id uuid, slug text, name text, is_demo boolean, status text, created_at timestamptz,
  members bigint, pending_invites bigint, athletes bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_platform_admin();
  return query
  select t.id, t.slug, t.name, t.is_demo, t.status, t.created_at,
    (select count(*) from public.memberships m where m.tenant_id = t.id and m.status = 'ativo'),
    (select count(*) from public.memberships m where m.tenant_id = t.id and m.status = 'convidado'),
    (select count(*) from public.athletes a where a.tenant_id = t.id and a.status <> 'removido')
  from public.tenants t
  order by t.name;
end $$;

-- Só metadados de conta: e-mail, nome, clubes e perfis. Nenhum dado de atleta.
create function public.admin_list_users()
returns table (user_id uuid, email text, name text, last_sign_in_at timestamptz, platform_admin boolean, clubs jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_platform_admin();
  return query
  select u.id, u.email::text, p.name, u.last_sign_in_at,
    exists (select 1 from public.platform_admins pa where pa.user_id = u.id),
    coalesce((
      select jsonb_agg(jsonb_build_object('club', t.name, 'role', m.role, 'status', m.status) order by t.name)
      from public.memberships m join public.tenants t on t.id = m.tenant_id
      where m.user_id = u.id
    ), '[]'::jsonb)
  from auth.users u
  left join public.profiles p on p.id = u.id
  order by u.email;
end $$;

-- Cria clube vazio, com futebol habilitado e convite de admin opcional.
create function public.admin_create_tenant(p_slug text, p_name text, p_is_demo boolean, p_admin_email text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform app.require_platform_admin();
  insert into public.tenants (slug, name, is_demo)
  values (lower(trim(p_slug)), trim(p_name), coalesce(p_is_demo, false))
  returning id into v_id;
  insert into public.tenant_sports (tenant_id, sport_id) values (v_id, 'football');
  insert into public.subscriptions (tenant_id, plan_id, status) values (v_id, 'piloto', 'teste');
  if coalesce(trim(p_admin_email), '') <> '' then
    insert into public.memberships (tenant_id, invited_email, role, status, invited_by)
    values (v_id, lower(trim(p_admin_email)), 'admin', 'convidado', auth.uid());
  end if;
  return v_id;
end $$;

create function public.start_support_access(p_tenant uuid, p_reason text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_expires timestamptz;
begin
  perform app.require_platform_admin();
  update public.support_grants set revoked_at = now()
  where tenant_id = p_tenant and admin_user_id = auth.uid() and revoked_at is null and expires_at > now();
  insert into public.support_grants (tenant_id, admin_user_id, reason)
  values (p_tenant, auth.uid(), trim(p_reason))
  returning expires_at into v_expires;
  return v_expires;
end $$;

create function public.end_support_access(p_tenant uuid) returns void
language sql security definer set search_path = '' as $$
  update public.support_grants set revoked_at = now()
  where tenant_id = p_tenant and admin_user_id = auth.uid() and revoked_at is null and expires_at > now()
$$;

revoke execute on function
  public.is_platform_admin(), public.admin_list_tenants(), public.admin_list_users(),
  public.admin_create_tenant(text, text, boolean, text), public.start_support_access(uuid, text),
  public.end_support_access(uuid)
  from public, anon;
grant execute on function
  public.is_platform_admin(), public.admin_list_tenants(), public.admin_list_users(),
  public.admin_create_tenant(text, text, boolean, text), public.start_support_access(uuid, text),
  public.end_support_access(uuid)
  to authenticated;
