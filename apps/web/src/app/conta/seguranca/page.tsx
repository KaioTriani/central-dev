import { Badge, Button, Panel } from '@central/ui';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { removeFactor } from '@/lib/auth/mfa-actions';
import { safeNext } from '@/lib/safe-redirect';
import { createSupabaseServer } from '@/lib/supabase/server';
import { Enroll } from './enroll';

export const metadata = { title: 'Segurança da conta' };

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ obrigatorio?: string; voltar?: string }>;
}) {
  const { obrigatorio, voltar } = await searchParams;
  const next = safeNext(voltar ?? '/clubes');
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/entrar?voltar=/conta/seguranca');

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verified = (factors?.totp ?? []).filter((f) => f.status === 'verified');

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 px-5 py-10">
      <p className="eyebrow">Sua conta · {user.email}</p>
      <h1 className="font-display text-3xl font-semibold">Verificação em duas etapas</h1>
      {obrigatorio && verified.length === 0 && (
        <p role="note" className="border-l-2 border-warning bg-surface px-4 py-3 text-sm">
          Administradores precisam da verificação em duas etapas para acessar dados de atletas
          menores de idade. Ative abaixo para continuar.
        </p>
      )}
      <Panel>
        {verified.length > 0 ? (
          <div className="flex flex-col gap-4">
            <p className="flex items-center gap-3">
              <Badge tone="success">Ativa</Badge> Ao entrar, o sistema pede o código do aplicativo
              autenticador.
            </p>
            <ul className="flex flex-col divide-y divide-line text-sm">
              {verified.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 py-2">
                  <span>{f.friendly_name ?? 'Autenticador'}</span>
                  <form action={removeFactor.bind(null, f.id)}>
                    <Button type="submit" variant="danger">
                      Desativar
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
            <Link href={next} className="text-sm text-accent underline underline-offset-4">
              Continuar
            </Link>
          </div>
        ) : (
          <Enroll next={next} />
        )}
      </Panel>
    </main>
  );
}
