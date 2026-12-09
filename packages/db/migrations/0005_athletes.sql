-- Fase 1, bloco F: atletas e proteção de dados de menores (LGPD art. 14, ADR 0012).
-- Coleta mínima: sem CPF, endereço, saúde ou biometria.
-- Dados pessoais (nascimento, responsáveis) ficam em tabelas separadas, com acesso mais restrito
-- que o perfil esportivo: o RLS é por linha, então a separação é por tabela.

create type public.public_name_mode as enum ('completo', 'apelido', 'iniciais', 'oculto');
create type public.consent_scope as enum ('cadastro', 'imagem_interna', 'imagem_publica', 'video_analise', 'ia_visao');
create type public.athlete_status as enum ('ativo', 'inativo', 'removido');

-- Perfil esportivo (athletes.sport.view)
create table public.athletes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  full_name text not null,
  display_name text,
  dominant_foot text check (dominant_foot in ('direito', 'esquerdo', 'ambos')),
  primary_position text,
  secondary_positions text[] not null default '{}',
  height_cm int check (height_cm between 80 and 230),
  characteristics text,
  photo_url text,
  privacy_public_name public.public_name_mode not null default 'iniciais',
  privacy_public_photo boolean not null default false,
  status public.athlete_status not null default 'ativo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Dados pessoais (athletes.personal.view)
create table public.athlete_private (
  id uuid primary key references public.athletes(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  birth_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);

create table public.guardian_links (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  guardian_id uuid not null references public.guardians(id) on delete cascade,
  relationship text not null,
  is_legal_guardian boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (athlete_id, guardian_id)
);

-- Consentimento por finalidade. Linhas nunca são apagadas: revogar = preencher revoked_at.
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  guardian_id uuid references public.guardians(id) on delete set null,
  scope public.consent_scope not null,
  granted boolean not null,
  method text not null check (method in ('termo_digitalizado', 'link_digital')),
  document_url text,
  terms_version text not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  recorded_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index consents_athlete_scope on public.consents(athlete_id, scope, granted_at desc);

-- Elenco vivo: por temporada e categoria. O número é do elenco, não do atleta.
create table public.squads (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  season_id uuid not null references public.seasons(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  competition_id uuid references public.competitions(id) on delete set null,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.squad_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  squad_id uuid not null references public.squads(id) on delete cascade,
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  shirt_number int check (shirt_number between 0 and 99),
  joined_on date not null default current_date,
  left_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (left_on is null or left_on >= joined_on)
);
create unique index squad_entries_active_athlete on public.squad_entries(squad_id, athlete_id) where left_on is null;
create unique index squad_entries_active_number on public.squad_entries(squad_id, shirt_number)
  where left_on is null and shirt_number is not null;

-- Pedidos do titular (acesso, correção, exclusão).
create table public.data_subject_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  athlete_id uuid references public.athletes(id) on delete set null,
  type text not null check (type in ('acesso', 'correcao', 'exclusao')),
  requested_by_name text not null,
  status text not null default 'aberto' check (status in ('aberto', 'atendido', 'recusado')),
  notes text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Log de acesso a dados de atletas. Só a função app.log_athlete_access grava.
create table public.access_logs (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid,
  athlete_id uuid references public.athletes(id) on delete set null,
  action text not null check (action in ('view', 'view_personal', 'export', 'update')),
  at timestamptz not null default now()
);
create index access_logs_tenant_at on public.access_logs(tenant_id, at desc);

-- ---------------------------------------------------------------------------
-- Gatilhos, privilégios e RLS

do $$
declare
  t text;
  read_action text;
  write_action text;
begin
  for t, read_action, write_action in
    select * from (values
      ('athletes', 'athletes.sport.view', 'athletes.edit'),
      ('athlete_private', 'athletes.personal.view', 'athletes.edit'),
      ('guardians', 'athletes.personal.view', 'athletes.edit'),
      ('guardian_links', 'athletes.personal.view', 'athletes.edit'),
      ('consents', 'athletes.personal.view', 'athletes.consent.manage'),
      ('squads', 'athletes.sport.view', 'athletes.squad.manage'),
      ('squad_entries', 'athletes.sport.view', 'athletes.squad.manage'),
      ('data_subject_requests', 'athletes.erasure.handle', 'athletes.erasure.handle')
    ) as v(t, read_action, write_action)
  loop
    execute format('create trigger %1$s_touch before update on public.%1$I for each row execute function app.touch_updated_at()', t);
    execute format('create trigger %1$s_audit after insert or update or delete on public.%1$I for each row execute function app.audit()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %1$s_read on public.%1$I for select to authenticated using (app.can(tenant_id, %2$L))', t, read_action);
    execute format('create policy %1$s_insert on public.%1$I for insert to authenticated with check (app.can(tenant_id, %2$L))', t, write_action);
    execute format('create policy %1$s_update on public.%1$I for update to authenticated using (app.can(tenant_id, %2$L)) with check (app.can(tenant_id, %2$L))', t, write_action);
  end loop;
end $$;

-- Consentimento não se apaga (prova da base legal). Demais: apagar = mesma permissão de escrita.
create policy athletes_delete on public.athletes for delete to authenticated using (app.can(tenant_id, 'athletes.edit'));
create policy athlete_private_delete on public.athlete_private for delete to authenticated using (app.can(tenant_id, 'athletes.edit'));
create policy guardians_delete on public.guardians for delete to authenticated using (app.can(tenant_id, 'athletes.edit'));
create policy guardian_links_delete on public.guardian_links for delete to authenticated using (app.can(tenant_id, 'athletes.edit'));
create policy squads_delete on public.squads for delete to authenticated using (app.can(tenant_id, 'athletes.squad.manage'));
create policy squad_entries_delete on public.squad_entries for delete to authenticated using (app.can(tenant_id, 'athletes.squad.manage'));
revoke delete on public.consents, public.data_subject_requests from authenticated;

-- Consentimento: depois de gravado, só pode ser revogado (não reescrito).
create function app.consents_only_revoke() returns trigger
language plpgsql as $$
begin
  if (to_jsonb(new) - 'revoked_at' - 'updated_at' - 'document_url' - 'guardian_id')
     is distinct from (to_jsonb(old) - 'revoked_at' - 'updated_at' - 'document_url' - 'guardian_id')
     -- documento e vínculo com o responsável só podem ser removidos (anonimização), nunca trocados
     or (new.document_url is not null and new.document_url is distinct from old.document_url)
     or (new.guardian_id is not null and new.guardian_id is distinct from old.guardian_id) then
    raise exception 'Consentimento registrado não pode ser alterado, só revogado' using errcode = '42501';
  end if;
  if old.revoked_at is not null and new.revoked_at is distinct from old.revoked_at then
    raise exception 'Consentimento já revogado' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger consents_only_revoke before update on public.consents
  for each row execute function app.consents_only_revoke();

alter table public.access_logs enable row level security;
alter table public.access_logs force row level security;
grant select on public.access_logs to authenticated;
create policy access_logs_read on public.access_logs for select to authenticated
  using (app.can(tenant_id, 'club.audit.view'));

create trigger athlete_private_same_tenant before insert or update on public.athlete_private
  for each row execute function app.same_tenant_refs('id', 'athletes');
create trigger guardian_links_same_tenant before insert or update on public.guardian_links
  for each row execute function app.same_tenant_refs('athlete_id', 'athletes', 'guardian_id', 'guardians');
create trigger consents_same_tenant before insert or update on public.consents
  for each row execute function app.same_tenant_refs('athlete_id', 'athletes', 'guardian_id', 'guardians');
create trigger squads_same_tenant before insert or update on public.squads
  for each row execute function app.same_tenant_refs('season_id', 'seasons', 'category_id', 'categories', 'competition_id', 'competitions');
create trigger squad_entries_same_tenant before insert or update on public.squad_entries
  for each row execute function app.same_tenant_refs('squad_id', 'squads', 'athlete_id', 'athletes');
create trigger dsr_same_tenant before insert or update on public.data_subject_requests
  for each row execute function app.same_tenant_refs('athlete_id', 'athletes');

-- ---------------------------------------------------------------------------
-- Regras de LGPD

-- Consentimento vigente de uma finalidade: o registro mais recente concedido e não revogado.
create function app.has_consent(p_athlete uuid, p_scope public.consent_scope) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select c.granted and c.revoked_at is null
    from public.consents c
    where c.athlete_id = p_athlete and c.scope = p_scope
    order by c.granted_at desc, c.created_at desc
    limit 1
  ), false)
$$;
grant execute on function app.has_consent(uuid, public.consent_scope) to authenticated;

-- Situação de consentimento por atleta, para listas e alertas (sem dados do responsável).
create view public.athlete_consent_status with (security_invoker = true) as
  select a.id as athlete_id, a.tenant_id,
    app.has_consent(a.id, 'cadastro') as cadastro,
    app.has_consent(a.id, 'imagem_interna') as imagem_interna,
    app.has_consent(a.id, 'imagem_publica') as imagem_publica,
    app.has_consent(a.id, 'video_analise') as video_analise,
    app.has_consent(a.id, 'ia_visao') as ia_visao
  from public.athletes a;
grant select on public.athlete_consent_status to authenticated;

-- Nome que pode ser mostrado fora da área restrita.
create function app.public_name(full_name text, display_name text, mode public.public_name_mode)
returns text language sql immutable set search_path = '' as $$
  select case mode
    when 'completo' then full_name
    when 'apelido' then coalesce(nullif(trim(display_name), ''), (
      select string_agg(upper(left(p, 1)) || '.', ' ')
      from unnest(regexp_split_to_array(trim(full_name), '\s+')) as p
      where length(p) > 2 or p ~ '^[A-ZÀ-Ý]'
    ))
    when 'iniciais' then (
      select string_agg(upper(left(p, 1)) || '.', ' ')
      from unnest(regexp_split_to_array(trim(full_name), '\s+')) as p
      where length(p) > 2 or p ~ '^[A-ZÀ-Ý]'
    )
    else null
  end
$$;

-- Visão pública (observador, e no futuro overlays): só o que a privacidade permite.
-- Roda como dono (ignora o RLS de athletes) e filtra pela permissão de quem consulta.
create view public.athletes_public as
  select a.id, a.tenant_id,
    app.public_name(a.full_name, a.display_name, a.privacy_public_name) as public_name,
    a.primary_position,
    case when a.privacy_public_photo and app.has_consent(a.id, 'imagem_publica') then a.photo_url end as photo_url
  from public.athletes a
  where a.status <> 'removido'
    and a.privacy_public_name <> 'oculto'
    and app.can(a.tenant_id, 'athletes.public.view');
grant select on public.athletes_public to authenticated;

-- Registro de acesso a dados de atleta, chamado pela aplicação ao abrir um perfil.
create function app.log_athlete_access(p_athlete uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t uuid;
begin
  select tenant_id into t from public.athletes where id = p_athlete;
  if t is null or not app.is_member(t) then
    raise exception 'Atleta não encontrado' using errcode = '42501';
  end if;
  insert into public.access_logs (tenant_id, user_id, athlete_id, action)
  values (t, auth.uid(), p_athlete, p_action);
end $$;
grant execute on function app.log_athlete_access(uuid, text) to authenticated;

-- Exclusão a pedido: anonimiza o atleta. Estatísticas da equipe continuam corretas,
-- nada que identifique a pessoa permanece.
create function app.anonymize_athlete(p_athlete uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t uuid;
begin
  select tenant_id into t from public.athletes where id = p_athlete;
  if t is null or not app.can(t, 'athletes.erasure.handle') then
    raise exception 'Sem permissão para anonimizar este atleta' using errcode = '42501';
  end if;

  update public.athletes set
    full_name = 'Atleta removido',
    display_name = null,
    dominant_foot = null,
    height_cm = null,
    characteristics = null,
    photo_url = null,
    privacy_public_name = 'oculto',
    privacy_public_photo = false,
    status = 'removido'
  where id = p_athlete;

  delete from public.athlete_private where id = p_athlete;

  -- responsáveis ligados só a este atleta são apagados; consentimentos ficam sem o vínculo
  delete from public.guardians g
  where g.id in (select guardian_id from public.guardian_links where athlete_id = p_athlete)
    and not exists (
      select 1 from public.guardian_links o
      where o.guardian_id = g.id and o.athlete_id <> p_athlete
    );
  delete from public.guardian_links where athlete_id = p_athlete;
  update public.consents set document_url = null where athlete_id = p_athlete;

  -- o histórico de auditoria não pode guardar o que acabou de ser apagado
  update public.audit_log set diff = null
  where tenant_id = t and (
    row_id = p_athlete::text
    or (table_name in ('athlete_private', 'guardian_links', 'consents') and diff::text like '%' || p_athlete::text || '%')
    or (table_name = 'guardians' and row_id not in (select id::text from public.guardians))
  );
end $$;
grant execute on function app.anonymize_athlete(uuid) to authenticated;

grant all on all tables in schema public to service_role;
