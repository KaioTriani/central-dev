import { isSupabaseConfigured } from '@/lib/env';
import { safeNext } from '@/lib/safe-redirect';
import { LoginForm } from './login-form';

export const metadata = { title: 'Entrar' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ voltar?: string; erro?: string }>;
}) {
  const { voltar, erro } = await searchParams;
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-5xl md:grid-cols-[1.1fr_1fr]">
      <section className="hidden flex-col justify-between border-r border-line p-10 md:flex">
        <p className="eyebrow">Central de inteligência esportiva</p>
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-5xl font-semibold leading-[1.02]">
            O jogo vira dado.
            <br />
            <span className="text-accent">O dado vira decisão.</span>
          </h1>
          <p className="max-w-md font-serif text-lg text-muted">
            Registro ao vivo, estatísticas e análise para a comissão técnica. Cada número tem origem
            e autor.
          </p>
        </div>
        <p className="text-xs text-muted">Acesso por convite do clube.</p>
      </section>

      <section className="flex flex-col justify-center gap-8 p-6 md:p-12">
        <div className="flex flex-col gap-2">
          <p className="eyebrow md:hidden">Central de inteligência esportiva</p>
          <h2 className="font-display text-3xl font-semibold">Entrar</h2>
          <p className="text-sm text-muted">Use o e-mail em que você recebeu o convite.</p>
        </div>
        {!isSupabaseConfigured && (
          <p role="alert" className="border border-warning/50 px-4 py-3 text-sm text-warning">
            O banco de dados ainda não foi configurado neste ambiente (apps/web/.env.local).
          </p>
        )}
        {erro && (
          <p role="alert" className="border border-danger/50 px-4 py-3 text-sm text-danger">
            O link expirou ou já foi usado. Peça um novo abaixo.
          </p>
        )}
        <LoginForm next={safeNext(voltar)} disabled={!isSupabaseConfigured} />
      </section>
    </main>
  );
}
