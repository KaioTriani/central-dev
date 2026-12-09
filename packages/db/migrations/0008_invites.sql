-- Fase 1, tarefa 14: convites. O admin cria o vínculo com o e-mail convidado
-- (user_id nulo, status 'convidado'); no primeiro login, app.accept_invites() liga o usuário.

create unique index memberships_pending_invite
  on public.memberships(tenant_id, lower(invited_email)) where user_id is null;

-- O convite precisa nascer como 'convidado' e sem usuário: o admin não ativa ninguém à força.
create function app.invites_start_pending() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and new.user_id is null then
    new.status := 'convidado';
    new.invited_by := auth.uid();
    new.invited_email := lower(trim(new.invited_email));
  end if;
  return new;
end $$;
create trigger memberships_invite_pending before insert on public.memberships
  for each row execute function app.invites_start_pending();

-- Liga os convites pendentes ao usuário logado, pelo e-mail da conta. Retorna quantos aceitou.
create function app.accept_invites() returns int
language plpgsql security definer set search_path = '' as $$
declare
  my_email text;
  n int;
begin
  select lower(email) into my_email from auth.users where id = auth.uid();
  if my_email is null then return 0; end if;
  update public.memberships m
     set user_id = auth.uid(), status = 'ativo'
   where m.user_id is null and m.invited_email = my_email and m.status = 'convidado'
     and not exists (
       select 1 from public.memberships o where o.tenant_id = m.tenant_id and o.user_id = auth.uid()
     );
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function app.accept_invites() from public, anon;
grant execute on function app.accept_invites() to authenticated;

-- Cria o perfil público na primeira entrada (nome provisório = parte do e-mail).
create function app.ensure_profile() returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, email)
  select u.id, split_part(u.email, '@', 1), u.email from auth.users u where u.id = auth.uid()
  on conflict (id) do nothing;
end $$;
revoke execute on function app.ensure_profile() from public, anon;
grant execute on function app.ensure_profile() to authenticated;
