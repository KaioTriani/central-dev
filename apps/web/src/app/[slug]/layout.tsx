import { ROLE_LABELS } from '@central/domain';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { endSupport } from '@/lib/admin/actions';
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
  const { club, role, support } = await loadClub(slug);
  return (
    <AppShell
      club={club}
      roleLabel={support ? `Suporte · ${ROLE_LABELS[role]}` : ROLE_LABELS[role]}
    >
      {support && (
        <div
          role="note"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 border-l-2 border-warning bg-surface px-4 py-3 text-sm"
        >
          <span>
            Acesso de suporte, só leitura, até{' '}
            {new Date(support.expiresAt).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
              timeZone: 'America/Fortaleza',
            })}
            . Motivo: {support.reason}. Fica registrado na auditoria do clube.
          </span>
          <form action={endSupport.bind(null, club.id)}>
            <button
              type="submit"
              className="min-h-11 text-sm font-semibold text-warning underline underline-offset-4"
            >
              Encerrar acesso
            </button>
          </form>
        </div>
      )}
      {children}
    </AppShell>
  );
}
