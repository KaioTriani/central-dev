import { can } from '@central/permissions';
import { Panel } from '@central/ui';
import Link from 'next/link';
import { ResourceSection } from '@/components/catalog/resource-section';
import { PageHeader } from '@/components/page-header';
import { loadClub } from '@/lib/club/load';
import { SettingsForm } from './settings-form';

export const metadata = { title: 'Clube' };

export default async function ClubPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { club, role } = await loadClub(slug);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Clube" title={club.name}>
        <div className="flex flex-wrap gap-2">
          {can(role, 'club.audit.view') && (
            <Link
              href={`/${slug}/clube/auditoria`}
              className="inline-flex min-h-11 items-center border border-line px-4 text-sm font-semibold uppercase tracking-[0.06em] hover:border-muted"
            >
              Auditoria
            </Link>
          )}
          {can(role, 'club.members.manage') && (
            <Link
              href={`/${slug}/clube/membros`}
              className="inline-flex min-h-11 items-center border border-line px-4 text-sm font-semibold uppercase tracking-[0.06em] hover:border-muted"
            >
              Membros e convites
            </Link>
          )}
        </div>
      </PageHeader>

      {can(role, 'club.settings.edit') && (
        <Panel title="Identidade">
          <SettingsForm
            slug={slug}
            initial={{
              name: club.name,
              shortName: club.shortName ?? '',
              crestUrl: club.crestUrl ?? '',
              accent: club.theme.accent,
              accentStrong: club.theme.accentStrong,
            }}
          />
        </Panel>
      )}

      <ResourceSection slug={slug} resource="staff" />
      <ResourceSection slug={slug} resource="opponents" />
      <ResourceSection slug={slug} resource="venues" />
    </div>
  );
}
