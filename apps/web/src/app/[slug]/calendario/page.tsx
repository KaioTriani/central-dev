import { can } from '@central/permissions';
import { ResourceSection } from '@/components/catalog/resource-section';
import {
  MonthCalendar,
  monthRange,
  parseMonth,
  type CalendarItem,
} from '@/components/month-calendar';
import { PageHeader } from '@/components/page-header';
import { loadClub } from '@/lib/club/load';
import { createSupabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Calendário' };

export default async function CalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ mes?: string }>;
}) {
  const { slug } = await params;
  const { mes } = await searchParams;
  const { club, role } = await loadClub(slug);
  const ym = parseMonth(mes);
  const range = monthRange(ym);

  let items: CalendarItem[] = [];
  if (can(role, 'catalog.calendar.view')) {
    const supabase = await createSupabaseServer();
    const { data } = await supabase
      .from('calendar_events')
      .select('id, type, title, starts_at')
      .eq('tenant_id', club.id)
      .gte('starts_at', range.startIso)
      .lt('starts_at', range.endIso)
      .order('starts_at');
    items = (data ?? []) as CalendarItem[];
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Agenda" title="Calendário" />
      {/* grade do mês no computador; no celular fica a lista abaixo */}
      <div className="hidden md:block">
        <MonthCalendar slug={slug} year={ym.year} month={ym.month} items={items} />
      </div>
      <ResourceSection slug={slug} resource="calendar" />
    </div>
  );
}
