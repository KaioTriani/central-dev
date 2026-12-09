-- Fase 1, bloco B: plataforma, tenants, membros e auditoria.
-- Regras: toda tabela de clube tem tenant_id NOT NULL e RLS forçado (docs/modelo-de-dados.md).


create schema if not exists app;
grant usage on schema app to authenticated, service_role;

create type public.member_role as enum (
  'admin', 'treinador', 'auxiliar', 'analista', 'preparador', 'diretor', 'observador', 'operador'
);
create type public.member_status as enum ('convidado', 'ativo', 'suspenso');

-- updated_at automático
create function app.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Planos (cobrança só na Fase 6; o plano "piloto" já existe)
create table public.plans (
  id text primary key,
  name text not null,
  max_live_matches int not null default 1,
  video_storage_gb int not null default 0,
  gpu_hours_month numeric not null default 0,
  created_at timestamptz not null default now()
);
insert into public.plans (id, name, max_live_matches) values ('piloto', 'Piloto', 2);

-- ---------------------------------------------------------------------------
-- Clubes
create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  short_name text,
  crest_url text,
  theme jsonb not null default '{}'::jsonb,
  plan_id text not null references public.plans(id) default 'piloto',
  status text not null default 'ativo' check (status in ('ativo', 'suspenso')),
  data_region text not null default 'sa-east-1',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger tenants_touch before update on public.tenants
  for each row execute function app.touch_updated_at();

-- Perfil público do usuário (adultos da comissão). auth.users é do Supabase Auth.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  phone text,
  locale text not null default 'pt-BR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function app.touch_updated_at();

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  invited_email text,
  role public.member_role not null,
  status public.member_status not null default 'convidado',
  invited_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, user_id),
  check (user_id is not null or invited_email is not null)
);
create index memberships_user_idx on public.memberships(user_id);
create trigger memberships_touch before update on public.memberships
  for each row execute function app.touch_updated_at();

-- Super-admin da ZionHub. Acesso cruzado só pelo servidor (service_role), sempre auditado.
create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  plan_id text not null references public.plans(id),
  status text not null default 'ativa' check (status in ('ativa', 'cancelada', 'teste')),
  starts_on date not null default current_date,
  ends_on date,
  created_at timestamptz not null default now()
);

-- Modalidades. A definição (regras, eventos, fórmulas) mora em packages/sports.
create table public.sports (
  id text primary key,
  name text not null,
  definition_version text not null
);
insert into public.sports (id, name, definition_version) values ('football', 'Futebol de campo', '1.0.0');

create table public.tenant_sports (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sport_id text not null references public.sports(id),
  created_at timestamptz not null default now(),
  unique (tenant_id, sport_id)
);

-- Auditoria de escrita. Só gatilhos (security definer) gravam aqui.
create table public.audit_log (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  table_name text not null,
  row_id text,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  actor_user_id uuid,
  at timestamptz not null default now(),
  diff jsonb
);
create index audit_log_tenant_at_idx on public.audit_log(tenant_id, at desc);

-- ---------------------------------------------------------------------------
-- Funções de acesso. security definer para poderem ler memberships sem recursão de RLS.

create function app.is_member(t uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.tenant_id = t and m.user_id = auth.uid() and m.status = 'ativo'
  )
$$;

create function app.has_role(t uuid, roles public.member_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.tenant_id = t and m.user_id = auth.uid() and m.status = 'ativo'
      and m.role = any(roles)
  )
$$;

-- Gatilho genérico: garante que as chaves estrangeiras de uma linha apontam para o mesmo tenant.
-- Uso: execute function app.same_tenant_refs('coluna', 'tabela', 'coluna2', 'tabela2', ...)
create function app.same_tenant_refs() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  i int;
  col text;
  ref_table text;
  ref_id uuid;
  ref_tenant uuid;
  row_json jsonb := to_jsonb(new);
begin
  for i in 0 .. (tg_nargs / 2) - 1 loop
    col := tg_argv[i * 2];
    ref_table := tg_argv[i * 2 + 1];
    ref_id := (row_json ->> col)::uuid;
    if ref_id is not null then
      execute format('select tenant_id from public.%I where id = $1', ref_table)
        into ref_tenant using ref_id;
      if ref_tenant is distinct from new.tenant_id then
        raise exception 'Referência de outro clube em %.% (%)', tg_table_name, col, ref_table
          using errcode = '23503';
      end if;
    end if;
  end loop;
  return new;
end $$;

-- Gatilho genérico de auditoria.
create function app.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rec jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  tenant uuid := coalesce((rec ->> 'tenant_id')::uuid, case when tg_table_name = 'tenants' then (rec ->> 'id')::uuid end);
begin
  insert into public.audit_log (tenant_id, table_name, row_id, action, actor_user_id, diff)
  values (
    tenant, tg_table_name, rec ->> 'id', tg_op, auth.uid(),
    case
      when tg_op = 'UPDATE' then jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new))
      else rec
    end
  );
  return null;
end $$;

create trigger tenants_audit after update on public.tenants
  for each row execute function app.audit();
create trigger memberships_audit after insert or update or delete on public.memberships
  for each row execute function app.audit();
create trigger tenant_sports_audit after insert or update or delete on public.tenant_sports
  for each row execute function app.audit();

-- ---------------------------------------------------------------------------
-- Privilégios base. O RLS decide linha a linha; sem política, nada passa.
grant select on public.plans, public.sports to authenticated;
grant select, update on public.tenants to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.memberships, public.tenant_sports to authenticated;
grant select on public.subscriptions, public.audit_log to authenticated;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
