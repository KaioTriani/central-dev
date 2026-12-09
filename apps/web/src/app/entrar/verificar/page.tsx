import { redirect } from 'next/navigation';
import { CodeForm } from '@/components/forms/code-form';
import { safeNext } from '@/lib/safe-redirect';
import { createSupabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Código de verificação' };

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ voltar?: string }>;
}) {
  const { voltar } = await searchParams;
  const next = safeNext(voltar ?? '/clubes');
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/entrar');

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel === 'aal2') redirect(next);
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = (factors?.totp ?? []).find((f) => f.status === 'verified');
  if (!factor) redirect(next);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-10">
      <p className="eyebrow">{user.email}</p>
      <h1 className="font-display text-3xl font-semibold">Código de verificação</h1>
      <p className="text-sm text-muted">
        Abra o aplicativo autenticador e digite o código de 6 números.
      </p>
      <CodeForm factorId={factor.id} next={next} label="Entrar" />
    </main>
  );
}
