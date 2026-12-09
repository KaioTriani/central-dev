-- Funções chamáveis pela API (supabase.rpc só enxerga o schema public).
-- São wrappers finos: a regra de acesso continua dentro das funções app.*.

create function public.accept_invites() returns int
language sql security invoker set search_path = '' as $$ select app.accept_invites() $$;

create function public.ensure_profile() returns void
language sql security invoker set search_path = '' as $$ select app.ensure_profile() $$;

create function public.log_athlete_access(p_athlete uuid, p_action text) returns void
language sql security invoker set search_path = '' as $$ select app.log_athlete_access(p_athlete, p_action) $$;

create function public.anonymize_athlete(p_athlete uuid) returns void
language sql security invoker set search_path = '' as $$ select app.anonymize_athlete(p_athlete) $$;

revoke execute on function
  public.accept_invites(), public.ensure_profile(),
  public.log_athlete_access(uuid, text), public.anonymize_athlete(uuid)
  from public, anon;
grant execute on function
  public.accept_invites(), public.ensure_profile(),
  public.log_athlete_access(uuid, text), public.anonymize_athlete(uuid)
  to authenticated;
