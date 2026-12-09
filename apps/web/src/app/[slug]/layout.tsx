import { ROLE_LABELS } from '@central/domain';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { loadClub } from '@/lib/club/load';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { club } = await loadClub(slug);
  return {
    title: {
      default: club.shortName ?? club.name,
      template: `%s · ${club.shortName ?? club.name}`,
    },
  };
}

export default async function ClubLayout({
  params,
  children,
}: {
  params: Promise<{ slug: string }>;
  children: ReactNode;
}) {
  const { slug } = await params;
  const { club, role } = await loadClub(slug);
  return (
    <AppShell club={club} roleLabel={ROLE_LABELS[role]}>
      {children}
    </AppShell>
  );
}
