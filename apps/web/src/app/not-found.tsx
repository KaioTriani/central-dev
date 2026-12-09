import Link from 'next/link';

export const metadata = { title: 'Página não encontrada' };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5">
      <p className="eyebrow">Erro 404</p>
      <h1 className="font-display text-3xl font-semibold">Página não encontrada</h1>
      <p className="text-sm text-muted">
        O endereço não existe ou você não tem acesso a ele. Se deveria ter, peça um convite ao
        administrador do clube.
      </p>
      <Link href="/clubes" className="text-accent underline underline-offset-4">
        Ir para seus clubes
      </Link>
    </main>
  );
}
