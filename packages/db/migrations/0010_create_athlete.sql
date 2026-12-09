-- Cadastro de atleta numa transação só: perfil esportivo, nascimento e responsável legal.
-- security invoker: o RLS de quem chama vale para cada insert (só admin e treinador criam).
create function public.create_athlete(
  p_tenant uuid,
  p_full_name text,
  p_display_name text,
  p_birth_date date,
  p_position text,
  p_dominant_foot text,
  p_guardian_name text,
  p_guardian_email text,
  p_guardian_phone text,
  p_relationship text
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_athlete uuid;
  v_guardian uuid;
begin
  if p_birth_date > current_date or p_birth_date < date '1950-01-01' then
    raise exception 'Data de nascimento inválida' using errcode = '23514';
  end if;

  insert into public.athletes (tenant_id, full_name, display_name, primary_position, dominant_foot)
  values (p_tenant, trim(p_full_name), nullif(trim(p_display_name), ''), p_position, p_dominant_foot)
  returning id into v_athlete;

  insert into public.athlete_private (id, tenant_id, birth_date) values (v_athlete, p_tenant, p_birth_date);

  -- menor de 18 anos exige responsável legal
  if p_guardian_name is null or trim(p_guardian_name) = '' then
    if age(p_birth_date) < interval '18 years' then
      raise exception 'Responsável legal obrigatório para menor de idade' using errcode = '23514';
    end if;
  else
    insert into public.guardians (tenant_id, full_name, email, phone)
    values (p_tenant, trim(p_guardian_name), nullif(lower(trim(p_guardian_email)), ''), nullif(trim(p_guardian_phone), ''))
    returning id into v_guardian;
    insert into public.guardian_links (tenant_id, athlete_id, guardian_id, relationship)
    values (p_tenant, v_athlete, v_guardian, coalesce(nullif(trim(p_relationship), ''), 'responsável'));
  end if;

  return v_athlete;
end $$;

revoke execute on function public.create_athlete(uuid, text, text, date, text, text, text, text, text, text) from public, anon;
grant execute on function public.create_athlete(uuid, text, text, date, text, text, text, text, text, text) to authenticated;
