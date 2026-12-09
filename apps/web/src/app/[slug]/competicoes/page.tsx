import { ResourceSection } from '@/components/catalog/resource-section';
import { PageHeader } from '@/components/page-header';

export const metadata = { title: 'Competições' };

export default async function CompetitionsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Cadastros" title="Temporadas e competições" />
      <p className="max-w-prose text-sm text-muted">
        Ordem sugerida: temporada, categoria e depois as competições. Duração dos tempos e limite de
        substituições vêm do regulamento de cada competição; se não souber, deixe em branco.
      </p>
      <ResourceSection slug={slug} resource="seasons" />
      <ResourceSection slug={slug} resource="categories" />
      <ResourceSection slug={slug} resource="competitions" />
    </div>
  );
}
