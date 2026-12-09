import Link from 'next/link';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 p-6">
      <p className="eyebrow">Central de inteligência esportiva</p>
      <h1 className="font-display text-4xl font-semibold leading-tight">
        Do apito ao relatório, com números em que a comissão confia.
      </h1>
      <p className="text-muted">
        O acesso dos clubes é por convite. O login fica disponível quando o banco de dados da
        plataforma estiver conectado.
      </p>
      {process.env.NODE_ENV !== 'production' && (
        <Link href="/dev/componentes" className="text-accent underline underline-offset-4">
          Catálogo de componentes (desenvolvimento)
        </Link>
      )}
    </main>
  );
}
