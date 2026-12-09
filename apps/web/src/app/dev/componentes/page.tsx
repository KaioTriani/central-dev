import {
  Badge,
  Button,
  DataTable,
  DEFAULT_THEME,
  EmptyState,
  Field,
  Panel,
  Stat,
  VF4_THEME,
  contrastFailures,
  themeToCssVars,
  type ThemeTokens,
} from '@central/ui';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { AppShellPreview } from './shell-preview';

export const metadata = { title: 'Catálogo de componentes' };

const VF4 = { label: 'VF4', theme: VF4_THEME, demo: false };
const THEMES: Record<string, { label: string; theme: ThemeTokens; demo: boolean }> = {
  vf4: VF4,
  demo: { label: 'Clube Demo', theme: DEFAULT_THEME, demo: true },
};

// Linhas ilustrativas do catálogo: não são dados de nenhum clube.
const SAMPLE = [
  { id: '1', nome: 'Exemplo A', posicao: 'MC', numero: 8, status: 'ok' as const },
  { id: '2', nome: 'Exemplo B', posicao: 'ZAG', numero: 4, status: 'pendente' as const },
];

export default async function ComponentCatalog({
  searchParams,
}: {
  searchParams: Promise<{ tema?: string }>;
}) {
  if (process.env.NODE_ENV === 'production') notFound();
  const { tema = 'vf4' } = await searchParams;
  const current = THEMES[tema] ?? VF4;
  const failures = contrastFailures(current.theme);

  return (
    <div style={themeToCssVars(current.theme) as CSSProperties} className="min-h-dvh bg-bg">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 md:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Desenvolvimento · conteúdo ilustrativo</p>
            <h1 className="font-display text-3xl font-semibold">Catálogo de componentes</h1>
          </div>
          <nav aria-label="Tema" className="flex gap-2">
            {Object.entries(THEMES).map(([key, t]) => (
              <Link
                key={key}
                href={`?tema=${key}`}
                aria-current={key === tema ? 'true' : undefined}
                className={`min-h-11 rounded-[4px] border px-4 py-2.5 text-sm font-semibold uppercase tracking-[0.06em] ${
                  key === tema ? 'border-accent text-accent' : 'border-line text-muted'
                }`}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        </header>

        <Panel title="Contraste (WCAG AA)">
          {failures.length === 0 ? (
            <Badge tone="success">Todos os pares de cor passam AA</Badge>
          ) : (
            <ul className="text-sm text-danger">
              {failures.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="grid gap-6 md:grid-cols-2">
          <Panel title="Botões">
            <div className="flex flex-wrap gap-3">
              <Button>Salvar</Button>
              <Button variant="secondary">Cancelar</Button>
              <Button variant="ghost">Ver mais</Button>
              <Button variant="danger">Excluir</Button>
              <Button disabled>Desabilitado</Button>
            </div>
            <div className="mt-4">
              <Button size="lg" className="w-full">
                Alvo de toque grande (campo)
              </Button>
            </div>
          </Panel>

          <Panel title="Selos">
            <div className="flex flex-wrap gap-2">
              <Badge tone="live">Ao vivo</Badge>
              <Badge tone="accent">Confirmado</Badge>
              <Badge>Sugerido pela IA</Badge>
              <Badge tone="success">Consentimento ativo</Badge>
              <Badge tone="warning">Consentimento pendente</Badge>
              <Badge tone="danger">Descartado</Badge>
              <Badge tone="demo">Demonstração</Badge>
            </div>
          </Panel>
        </div>

        <Panel title="Números">
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            <Stat label="Exemplo grande" value="2 × 1" size="xl" />
            <Stat label="Com unidade" value={72} unit="min" />
            <Stat label="Sem dado" value={null} hint="nunca mostramos zero inventado" />
            <Stat label="Percentual" value="61" unit="%" hint="denominador > 0" />
          </div>
        </Panel>

        <div className="grid gap-6 md:grid-cols-2">
          <Panel title="Formulário">
            <form className="flex flex-col gap-4">
              <Field label="Nome de exibição" placeholder="Como aparece nas telas" />
              <Field
                label="Data de nascimento"
                type="date"
                hint="Visível só para admin e treinador"
              />
              <Field label="E-mail do responsável" type="email" error="Informe um e-mail válido" />
            </form>
          </Panel>
          <Panel title="Estado vazio">
            <EmptyState
              title="Nenhuma partida registrada"
              action={<Button variant="secondary">Agendar partida</Button>}
            >
              Os números do clube aparecem aqui depois do primeiro jogo registrado pelo operador.
            </EmptyState>
          </Panel>
        </div>

        <Panel title="Tabela densa">
          <DataTable
            caption="Tabela de exemplo"
            rows={SAMPLE}
            rowKey={(r) => r.id}
            columns={[
              { key: 'n', header: 'Nº', align: 'right', render: (r) => r.numero },
              { key: 'nome', header: 'Atleta', render: (r) => r.nome },
              { key: 'pos', header: 'Posição', render: (r) => r.posicao, hideOnMobile: true },
              {
                key: 'st',
                header: 'Consentimento',
                render: (r) =>
                  r.status === 'ok' ? (
                    <Badge tone="success">Ativo</Badge>
                  ) : (
                    <Badge tone="warning">Pendente</Badge>
                  ),
              },
            ]}
          />
        </Panel>

        <Panel title="Moldura da área do clube">
          <AppShellPreview theme={current.theme} demo={current.demo} label={current.label} />
        </Panel>
      </div>
    </div>
  );
}
