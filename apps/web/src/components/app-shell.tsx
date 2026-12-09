'use client';

import { DemoBanner, themeToCssVars, type ThemeTokens } from '@central/ui';
import { signOut } from '@/app/entrar/actions';
import {
  CalendarDays,
  LayoutDashboard,
  LogOut,
  Settings,
  Shield,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { CSSProperties, ReactNode } from 'react';

export interface ClubIdentity {
  slug: string;
  name: string;
  shortName: string | null;
  crestUrl: string | null;
  isDemo: boolean;
  theme: ThemeTokens;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** aparece na barra inferior do celular (máximo 5) */
  mobile: boolean;
}

function navFor(slug: string): NavItem[] {
  const base = `/${slug}`;
  return [
    { href: base, label: 'Início', icon: LayoutDashboard, mobile: true },
    { href: `${base}/partidas`, label: 'Partidas', icon: Swords, mobile: true },
    { href: `${base}/elenco`, label: 'Elenco', icon: Users, mobile: true },
    { href: `${base}/calendario`, label: 'Calendário', icon: CalendarDays, mobile: true },
    { href: `${base}/competicoes`, label: 'Competições', icon: Trophy, mobile: false },
    { href: `${base}/clube`, label: 'Clube', icon: Settings, mobile: true },
  ];
}

function Crest({ club, size }: { club: ClubIdentity; size: number }) {
  if (club.crestUrl) {
    return <img src={club.crestUrl} alt="" width={size} height={size} className="object-contain" />;
  }
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className="grid place-items-center rounded-[3px] border border-accent/60 text-accent"
    >
      <Shield size={size * 0.55} strokeWidth={1.75} />
    </span>
  );
}

/**
 * Moldura da área do clube: barra lateral no desktop, barra inferior no celular
 * (uso com uma mão, alvos de 56 px). Aplica o tema do clube via variáveis CSS.
 */
export function AppShell({
  club,
  roleLabel,
  children,
}: {
  club: ClubIdentity;
  /** perfil do usuário neste clube, mostrado no rodapé da barra lateral */
  roleLabel?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const items = navFor(club.slug);
  const isActive = (href: string) =>
    href === `/${club.slug}` ? pathname === href : pathname.startsWith(href);

  return (
    <div style={themeToCssVars(club.theme) as CSSProperties} className="min-h-dvh bg-bg text-text">
      {club.isDemo && <DemoBanner />}
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent"
      >
        Pular para o conteúdo
      </a>

      <div className="md:grid md:grid-cols-[232px_1fr]">
        {/* Barra lateral (desktop) */}
        <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface md:flex">
          <div className="flex items-center gap-3 border-b border-line px-4 py-4">
            <Crest club={club} size={36} />
            <div className="min-w-0">
              <p className="truncate font-display text-base font-semibold leading-tight">
                {club.shortName ?? club.name}
              </p>
              <p className="eyebrow truncate">{club.name}</p>
            </div>
          </div>
          <nav aria-label="Principal" className="flex flex-col gap-0.5 p-2">
            {items.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-[3px] px-3 text-sm font-medium ${
                    active
                      ? 'bg-surface-2 text-text shadow-[inset_2px_0_0_var(--c-accent)]'
                      : 'text-muted hover:bg-surface-2 hover:text-text'
                  }`}
                >
                  <item.icon size={18} strokeWidth={1.75} aria-hidden />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          {roleLabel && (
            <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 border-t border-line px-4 py-2">
              <span className="eyebrow w-full truncate pt-1">{roleLabel}</span>
              <Link
                href="/conta/seguranca"
                className="flex min-h-11 items-center text-xs text-muted underline-offset-4 hover:underline"
              >
                Segurança
              </Link>
              <form action={signOut}>
                <button
                  type="submit"
                  className="flex min-h-11 items-center gap-2 text-sm text-muted hover:text-text"
                >
                  <LogOut size={16} aria-hidden />
                  Sair
                </button>
              </form>
            </div>
          )}
        </aside>

        {/* Cabeçalho compacto (celular) */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur md:hidden">
          <Crest club={club} size={28} />
          <p className="truncate font-display text-base font-semibold">
            {club.shortName ?? club.name}
          </p>
        </header>

        <main id="conteudo" className="min-w-0 px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8">
          {children}
        </main>
      </div>

      {/* Barra inferior (celular) */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {items
          .filter((i) => i.mobile)
          .map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                  active ? 'text-accent' : 'text-muted'
                }`}
              >
                <item.icon size={22} strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                {item.label}
              </Link>
            );
          })}
      </nav>
    </div>
  );
}
