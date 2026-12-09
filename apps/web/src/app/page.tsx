import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServer } from '@/lib/supabase/server';

export default async function Home({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  // Se o Supabase devolver o link de entrada para a raiz (Site URL), repassa ao callback.
  const { code } = await searchParams;
  if (code) redirect(`/auth/callback?code=${encodeURIComponent(code)}`);

  if (isSupabaseConfigured) {
    const supabase = await createSupabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) redirect('/clubes');
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 p-6">
      <p className="eyebrow">Central de inteligência esportiva</p>
      <h1 className="font-display text-4xl font-semibold leading-tight">
        Do apito ao relatório, com números em que a comissão confia.
      </h1>
      <p className="text-muted">O acesso dos clubes é por convite.</p>
      <div className="flex flex-wrap items-center gap-4">
        <Link
          href="/entrar"
          className="inline-flex min-h-14 items-center bg-accent px-6 font-semibold uppercase tracking-[0.06em] text-on-accent hover:bg-accent-strong"
        >
          Entrar
        </Link>
        {process.env.NODE_ENV !== 'production' && (
          <Link href="/dev/componentes" className="text-sm text-muted underline underline-offset-4">
            Catálogo de componentes
          </Link>
        )}
      </div>
    </main>
  );
}
