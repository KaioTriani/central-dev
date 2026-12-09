-- Apagar um clube inteiro dispara exclusões em cascata nas tabelas auditadas. O gatilho de
-- auditoria tentava registrar essas exclusões num clube que já não existe (chave estrangeira).
-- Quando o próprio clube está sendo apagado, não há onde registrar: o log dele some junto.
create or replace function app.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rec jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  tenant uuid := coalesce((rec ->> 'tenant_id')::uuid, case when tg_table_name = 'tenants' then (rec ->> 'id')::uuid end);
begin
  if tenant is null or not exists (select 1 from public.tenants where id = tenant) then
    return null;
  end if;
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
