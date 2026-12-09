import { can } from '@central/permissions';
import { Panel } from '@central/ui';
import { notFound } from 'next/navigation';
import { PageHeader } from '@/components/page-header';
import { loadClub } from '@/lib/club/load';
import { AthleteForm } from './athlete-form';

export const metadata = { title: 'Novo atleta' };

export default async function NewAthletePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { role } = await loadClub(slug);
  if (!can(role, 'athletes.edit')) notFound();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Elenco" title="Novo atleta" />
      <Panel>
        <AthleteForm slug={slug} />
      </Panel>
    </div>
  );
}
