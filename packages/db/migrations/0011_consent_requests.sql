-- Consentimento por link (plano da Fase 1, tarefa 29).
-- O clube gera um link de uso único para o responsável. O link carrega um token aleatório;
-- o banco guarda só o hash SHA-256. O responsável abre sem login, vê as finalidades e responde.

create table public.consent_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  guardian_id uuid not null references public.guardians(id) on delete cascade,
  token_hash text not null unique,
  scopes public.consent_scope[] not null check (cardinality(scopes) > 0),
  terms_version text not null,
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  cancelled_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index consent_requests_athlete on public.consent_requests(athlete_id, created_at desc);

create trigger consent_requests_touch before update on public.consent_requests
  for each row execute function app.touch_updated_at();
create trigger consent_requests_audit after insert or update or delete on public.consent_requests
  for each row execute function app.audit();
create trigger consent_requests_same_tenant before insert or update on public.consent_requests
  for each row execute function app.same_tenant_refs('athlete_id', 'athletes', 'guardian_id', 'guardians');

alter table public.consent_requests enable row level security;
alter table public.consent_requests force row level security;
grant select, update on public.consent_requests to authenticated;
create policy consent_requests_read on public.consent_requests for select to authenticated
  using (app.can(tenant_id, 'athletes.consent.manage'));
-- update só para cancelar um link; criar e responder passam pelas funções abaixo
create policy consent_requests_update on public.consent_requests for update to authenticated
  using (app.can(tenant_id, 'athletes.consent.manage'))
  with check (app.can(tenant_id, 'athletes.consent.manage'));

create function app.consent_token_hash(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
$$;

-- Gera o link. Devolve o token em claro uma única vez.
create function public.create_consent_request(
  p_athlete uuid,
  p_guardian uuid,
  p_scopes public.consent_scope[],
  p_terms_version text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_tenant uuid;
  v_token text;
begin
  select tenant_id into v_tenant from public.athletes where id = p_athlete and status <> 'removido';
  if v_tenant is null or not app.can(v_tenant, 'athletes.consent.manage') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.guardian_links where athlete_id = p_athlete and guardian_id = p_guardian
  ) then
    raise exception 'responsável não vinculado ao atleta' using errcode = '23514';
  end if;
  if coalesce(trim(p_terms_version), '') = '' then
    raise exception 'versão do termo obrigatória' using errcode = '23514';
  end if;

  -- um link aberto por responsável e atleta: o anterior deixa de valer
  update public.consent_requests set cancelled_at = now()
  where athlete_id = p_athlete and guardian_id = p_guardian and used_at is null and cancelled_at is null;

  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.consent_requests (tenant_id, athlete_id, guardian_id, token_hash, scopes, terms_version)
  values (v_tenant, p_athlete, p_guardian, app.consent_token_hash(v_token),
          (select array_agg(distinct s) from unnest(p_scopes) s), trim(p_terms_version));
  return v_token;
end $$;

-- O que a página pública mostra. Só o necessário para o responsável reconhecer o pedido.
create function public.consent_request_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  r record;
begin
  select cr.*, t.name as club_name, a.full_name as athlete_name, a.status as athlete_status,
         g.full_name as guardian_name
  into r
  from public.consent_requests cr
  join public.tenants t on t.id = cr.tenant_id
  join public.athletes a on a.id = cr.athlete_id
  join public.guardians g on g.id = cr.guardian_id
  where cr.token_hash = app.consent_token_hash(p_token);

  if not found or r.athlete_status = 'removido' or r.cancelled_at is not null then
    return jsonb_build_object('status', 'invalido');
  end if;
  if r.used_at is not null then
    return jsonb_build_object('status', 'respondido', 'club_name', r.club_name);
  end if;
  if r.expires_at < now() then
    return jsonb_build_object('status', 'expirado', 'club_name', r.club_name);
  end if;
  return jsonb_build_object(
    'status', 'aberto',
    'club_name', r.club_name,
    'athlete_name', r.athlete_name,
    'guardian_name', r.guardian_name,
    'scopes', to_jsonb(r.scopes),
    'terms_version', r.terms_version,
    'expires_at', r.expires_at
  );
end $$;

-- Resposta do responsável: grava uma linha de consentimento por finalidade pedida.
create function public.submit_consent_request(p_token text, p_accepted public.consent_scope[]) returns int
language plpgsql security definer set search_path = '' as $$
declare
  r public.consent_requests;
  s public.consent_scope;
  n int := 0;
begin
  select * into r from public.consent_requests
  where token_hash = app.consent_token_hash(p_token)
  for update;

  if not found or r.cancelled_at is not null or r.used_at is not null or r.expires_at < now() then
    raise exception 'link inválido, expirado ou já usado' using errcode = '22023';
  end if;
  if exists (select 1 from public.athletes where id = r.athlete_id and status = 'removido') then
    raise exception 'link inválido' using errcode = '22023';
  end if;

  foreach s in array r.scopes loop
    insert into public.consents (tenant_id, athlete_id, guardian_id, scope, granted, method, terms_version, recorded_by)
    values (r.tenant_id, r.athlete_id, r.guardian_id, s, s = any(coalesce(p_accepted, '{}')), 'link_digital',
            r.terms_version, null);
    n := n + 1;
  end loop;

  update public.consent_requests set used_at = now() where id = r.id;
  return n;
end $$;

revoke execute on function public.create_consent_request(uuid, uuid, public.consent_scope[], text) from public, anon;
grant execute on function public.create_consent_request(uuid, uuid, public.consent_scope[], text) to authenticated;
revoke execute on function public.consent_request_info(text), public.submit_consent_request(text, public.consent_scope[]) from public;
grant execute on function public.consent_request_info(text), public.submit_consent_request(text, public.consent_scope[])
  to anon, authenticated;
grant all on public.consent_requests to service_role;
