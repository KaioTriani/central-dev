import { EmptyState } from '@central/ui';
import Link from 'next/link';
import { PageHeader } from '@/components/page-header';

export const metadata = { title: 'Partidas' };

export default async function MatchesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Jogos" title="Partidas" />
      <EmptyState
        title="Registro de partidas chega na Fase 2"
        action={
          <Link href={`/${slug}/calendario`} className="text-accent underline underline-offset-4">
            Agendar jogos no calendário
          </Link>
        }
      >
        Escalação no campo virtual, operador ao vivo no celular, placar, cronômetro, estatísticas e
        painel ao vivo. Por enquanto, agende os jogos no calendário.
      </EmptyState>
    </div>
  );
}
