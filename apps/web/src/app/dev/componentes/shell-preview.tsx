'use client';

import { EmptyState, Stat, type ThemeTokens } from '@central/ui';
import { AppShell } from '@/components/app-shell';

export function AppShellPreview({
  theme,
  demo,
  label,
}: {
  theme: ThemeTokens;
  demo: boolean;
  label: string;
}) {
  return (
    <div className="relative h-[560px] overflow-auto border border-line [transform:translateZ(0)]">
      <AppShell
        club={{
          slug: 'previa',
          name: demo ? 'Clube Demo' : 'VF4 Futebol Clube',
          shortName: demo ? 'Demo' : 'VF4',
          crestUrl: null,
          isDemo: demo,
          theme,
        }}
      >
        <div className="flex flex-col gap-6">
          <div>
            <p className="eyebrow">Prévia do tema {label}</p>
            <h1 className="font-display text-2xl font-semibold">Início</h1>
          </div>
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
            <Stat label="Jogos na temporada" value={null} />
            <Stat label="Atletas no elenco" value={null} />
            <Stat label="Consentimentos pendentes" value={null} />
          </div>
          <EmptyState title="Ainda não há jogos registrados">
            Estados vazios em vez de números de exemplo.
          </EmptyState>
        </div>
      </AppShell>
    </div>
  );
}
