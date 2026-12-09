import { ResourceSection } from '@/components/catalog/resource-section';
import { PageHeader } from '@/components/page-header';

export const metadata = { title: 'Calendário' };

export default async function CalendarPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Agenda" title="Calendário" />
      <ResourceSection slug={slug} resource="calendar" />
    </div>
  );
}
