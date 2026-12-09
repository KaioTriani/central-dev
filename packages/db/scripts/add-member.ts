/**
 * Dá acesso a um usuário que já fez login ao menos uma vez.
 * Uso: pnpm --filter @central/db member:add <email> <slug-do-clube> [perfil]
 *      pnpm --filter @central/db member:add <email> --super-admin
 * Serve para o primeiro admin de cada clube; depois, o admin convida pela interface.
 */
import { isRole } from '@central/domain';
import { connect } from './env';

const [email, target, roleArg = 'admin'] = process.argv.slice(2);
if (!email || !target) {
  console.error('Uso: member:add <email> <slug> [perfil] | member:add <email> --super-admin');
  process.exit(1);
}

const client = await connect();
try {
  const user = await client.query<{ id: string }>(
    `select id from auth.users where lower(email) = lower($1)`,
    [email],
  );
  const userId = user.rows[0]?.id;
  if (!userId)
    throw new Error(`Nenhum usuário com o e-mail ${email}. A pessoa precisa entrar uma vez antes.`);

  if (target === '--super-admin') {
    await client.query(
      `insert into public.platform_admins (user_id) values ($1) on conflict do nothing`,
      [userId],
    );
    console.warn(`${email} agora é super-admin.`);
  } else {
    if (!isRole(roleArg)) throw new Error(`Perfil inválido: ${roleArg}`);
    const tenant = await client.query<{ id: string }>(
      `select id from public.tenants where slug = $1`,
      [target],
    );
    const tenantId = tenant.rows[0]?.id;
    if (!tenantId) throw new Error(`Clube não encontrado: ${target}`);
    await client.query(
      `insert into public.memberships (tenant_id, user_id, role, status) values ($1, $2, $3, 'ativo')
       on conflict (tenant_id, user_id) do update set role = excluded.role, status = 'ativo'`,
      [tenantId, userId, roleArg],
    );
    console.warn(`${email} agora é ${roleArg} em ${target}.`);
  }
} finally {
  await client.end();
}
