-- Fase 1, bloco E: cadastros do clube.
-- Durações e limites de substituição NÃO têm valor padrão: o clube informa por competição.

create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  starts_on date not null,
  ends_on date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create unique index seasons_one_current on public.seasons(tenant_id) where is_current;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sport_id text not null references public.sports(id),
  name text not null,
  birth_year_min int,
  birth_year_max int,
  gender text check (gender in ('masculino', 'feminino', 'misto')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.competitions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  season_id uuid references public.seasons(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  organizer text,
  format text,
  -- ex.: {"period_minutes": null, "max_substitutions": null}; nulo = ainda não informado
  rules_overrides jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.opponents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  short_name text,
  crest_url text,
  city text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null,
  city text,
  pitch_length_m numeric,
  pitch_width_m numeric,
  surface text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.staff_members (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  function text not null,
  license_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  type text not null check (type in ('jogo', 'treino', 'reuniao', 'outro')),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  venue_id uuid references public.venues(id) on delete set null,
  opponent_id uuid references public.opponents(id) on delete set null,
  competition_id uuid references public.competitions(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index calendar_events_tenant_start on public.calendar_events(tenant_id, starts_at);

-- updated_at, auditoria, mesma-tenant e RLS para cada tabela de cadastro.
do $$
declare
  t text;
  view_action text;
  edit_action text;
begin
  for t, view_action, edit_action in
    select * from (values
      ('seasons', 'catalog.seasons.view', 'catalog.seasons.edit'),
      ('categories', 'catalog.seasons.view', 'catalog.seasons.edit'),
      ('competitions', 'catalog.seasons.view', 'catalog.seasons.edit'),
      ('opponents', 'catalog.opponents.view', 'catalog.opponents.edit'),
      ('venues', 'catalog.opponents.view', 'catalog.opponents.edit'),
      ('staff_members', 'catalog.staff.view', 'catalog.staff.edit'),
      ('calendar_events', 'catalog.calendar.view', 'catalog.calendar.edit')
    ) as v(t, view_action, edit_action)
  loop
    execute format('create trigger %1$s_touch before update on public.%1$I for each row execute function app.touch_updated_at()', t);
    execute format('create trigger %1$s_audit after insert or update or delete on public.%1$I for each row execute function app.audit()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %1$s_read on public.%1$I for select to authenticated using (app.can(tenant_id, %2$L))', t, view_action);
    execute format('create policy %1$s_insert on public.%1$I for insert to authenticated with check (app.can(tenant_id, %2$L))', t, edit_action);
    execute format('create policy %1$s_update on public.%1$I for update to authenticated using (app.can(tenant_id, %2$L)) with check (app.can(tenant_id, %2$L))', t, edit_action);
    execute format('create policy %1$s_delete on public.%1$I for delete to authenticated using (app.can(tenant_id, %2$L))', t, edit_action);
  end loop;
end $$;

create trigger competitions_same_tenant before insert or update on public.competitions
  for each row execute function app.same_tenant_refs('season_id', 'seasons', 'category_id', 'categories');
create trigger calendar_events_same_tenant before insert or update on public.calendar_events
  for each row execute function app.same_tenant_refs(
    'venue_id', 'venues', 'opponent_id', 'opponents',
    'competition_id', 'competitions', 'category_id', 'categories'
  );
-- staff_members.user_id aponta para auth.users (sem tenant): o vínculo é validado na aplicação
-- contra memberships do mesmo clube.

grant all on all tables in schema public to service_role;
