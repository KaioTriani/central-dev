export const metadata = { title: 'Sem conexão' };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">
      <p className="eyebrow">Sem conexão</p>
      <h1 className="font-display text-3xl font-semibold">Você está offline</h1>
      <p className="text-muted">
        Esta página precisa de internet. Quando a conexão voltar, recarregue. No registro de jogo
        (Fase 2), os eventos ficarão guardados no aparelho e serão enviados sozinhos.
      </p>
    </main>
  );
}
