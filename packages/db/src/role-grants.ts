import { ACTIONS, rolesAllowed } from '@central/permissions';

/**
 * SQL da tabela app.role_grants: quais perfis podem cada ação sem depender de designação.
 * As políticas RLS chamam app.can(tenant_id, 'acao'), então banco e interface usam a mesma matriz.
 */
export function renderRoleGrantsSql(): string {
  const rows = ACTIONS.flatMap((action) =>
    rolesAllowed(action).map((role) => `  ('${action}', '${role}')`),
  );
  return `-- ARQUIVO GERADO por scripts/gen-grants.ts a partir de packages/permissions. Não edite à mão.

create table app.role_grants (
  action text not null,
  role public.member_role not null,
  primary key (action, role)
);

insert into app.role_grants (action, role) values
${rows.join(',\n')};

create function app.can(t uuid, act text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.memberships m
    join app.role_grants g on g.role = m.role and g.action = act
    where m.tenant_id = t and m.user_id = auth.uid() and m.status = 'ativo'
  )
$$;

grant execute on function app.can(uuid, text) to authenticated;
`;
}
