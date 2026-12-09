import {
  adminClient,
  anonClient,
  cleanup,
  EMAIL_DOMAIN,
  password,
  saveState,
  SLUG_A,
  SLUG_B,
  totp,
} from './support';

async function createUser(email: string, pass: string, name: string): Promise<string> {
  const db = adminClient();
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: pass,
    email_confirm: true,
  });
  if (error) throw error;
  const { error: e2 } = await db.from('profiles').upsert({ id: data.user.id, name, email });
  if (e2) throw e2;
  return data.user.id;
}

export default async function globalSetup() {
  const db = adminClient();
  await cleanup(db);

  // dois clubes descartáveis, marcados como demonstração (dados sintéticos)
  const { data: tenants, error } = await db
    .from('tenants')
    .insert([
      { slug: SLUG_A, name: 'E2E Clube A', is_demo: true },
      { slug: SLUG_B, name: 'E2E Clube B', is_demo: true },
    ])
    .select('id, slug');
  if (error || !tenants) throw error ?? new Error('tenants');
  const idOf = (slug: string) => tenants.find((t) => t.slug === slug)?.id as string;
  await db
    .from('tenant_sports')
    .insert(tenants.map((t) => ({ tenant_id: t.id, sport_id: 'football' })));

  const admin = { email: `admin@${EMAIL_DOMAIN}`, password: password() };
  const observer = { email: `observador@${EMAIL_DOMAIN}`, password: password() };
  const adminId = await createUser(admin.email, admin.password, 'Admin E2E');
  const observerId = await createUser(observer.email, observer.password, 'Observador E2E');
  const { error: e3 } = await db.from('memberships').insert([
    { tenant_id: idOf(SLUG_A), user_id: adminId, role: 'admin', status: 'ativo' },
    { tenant_id: idOf(SLUG_B), user_id: adminId, role: 'admin', status: 'ativo' },
    { tenant_id: idOf(SLUG_A), user_id: observerId, role: 'observador', status: 'ativo' },
  ]);
  if (e3) throw e3;

  // admin precisa de MFA: cadastra o autenticador pela API, como o app faria
  const client = anonClient();
  const { error: e4 } = await client.auth.signInWithPassword(admin);
  if (e4) throw e4;
  const { data: factor, error: e5 } = await client.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'e2e',
  });
  if (e5 || !factor) throw e5 ?? new Error('enroll');
  const code = totp(factor.totp.secret);
  const { error: e6 } = await client.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (e6) throw e6;
  await client.auth.signOut();

  saveState({ admin: { ...admin, totpSecret: factor.totp.secret }, observer, lastCode: code });
}
