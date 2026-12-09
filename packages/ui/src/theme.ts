/**
 * Tokens de tema por clube (tenants.theme). A interface só usa as variáveis CSS geradas aqui,
 * nunca cores fixas, para que cada clube tenha a própria identidade.
 */
export interface ThemeTokens {
  /** fundo da aplicação */
  bg: string;
  /** painéis e cartões */
  surface: string;
  /** painéis elevados, linhas alternadas, campos */
  surface2: string;
  /** bordas e divisórias */
  line: string;
  text: string;
  /** texto secundário */
  muted: string;
  /** cor de destaque do clube */
  accent: string;
  /** destaque mais forte (hover, números em evidência) */
  accentStrong: string;
  /** texto sobre o destaque */
  onAccent: string;
  /** ao vivo: selo com fundo live e texto onLive */
  live: string;
  onLive: string;
  /** equipe adversária em gráficos e campo */
  rival: string;
  success: string;
  warning: string;
  danger: string;
  fontSans: string;
  fontSerif: string;
}

/** Tema do VF4, a partir da identidade do site oficial. */
export const VF4_THEME: ThemeTokens = {
  bg: '#000000',
  surface: '#141414',
  surface2: '#1d1d1d',
  line: '#2e2e2e',
  text: '#ffffff',
  muted: '#a3a3a3',
  accent: '#c8902f',
  accentStrong: '#e0ad55',
  onAccent: '#000000',
  live: '#e5241b',
  onLive: '#ffffff',
  rival: '#7fb2ff',
  success: '#4cc38a',
  warning: '#f0b429',
  danger: '#ff6b5e',
  fontSans: 'Saira',
  fontSerif: 'Source Serif 4',
};

/**
 * Tema provisório da plataforma, usado quando o clube ainda não definiu o seu
 * e no tenant Clube Demo. Identidade final da Central em aberto (docs/perguntas.md, item 4).
 */
export const DEFAULT_THEME: ThemeTokens = {
  bg: '#0b0d10',
  surface: '#14171c',
  surface2: '#1b1f26',
  line: '#2a303a',
  text: '#f2f4f7',
  muted: '#9aa3b2',
  accent: '#3fb8af',
  accentStrong: '#6fd6ce',
  onAccent: '#06100f',
  live: '#e5241b',
  onLive: '#ffffff',
  rival: '#f2a65a',
  success: '#4cc38a',
  warning: '#f0b429',
  danger: '#ff6b5e',
  fontSans: 'Saira',
  fontSerif: 'Source Serif 4',
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Junta o tema salvo no banco com o padrão, ignorando valores inválidos. */
export function resolveTheme(stored: unknown): ThemeTokens {
  const theme = { ...DEFAULT_THEME };
  if (stored && typeof stored === 'object') {
    for (const [key, value] of Object.entries(stored)) {
      if (!(key in theme) || typeof value !== 'string') continue;
      const k = key as keyof ThemeTokens;
      if (k.startsWith('font') || HEX.test(value)) theme[k] = value;
    }
  }
  return theme;
}

const CSS_NAMES: Record<keyof ThemeTokens, string> = {
  bg: '--c-bg',
  surface: '--c-surface',
  surface2: '--c-surface-2',
  line: '--c-line',
  text: '--c-text',
  muted: '--c-muted',
  accent: '--c-accent',
  accentStrong: '--c-accent-strong',
  onAccent: '--c-on-accent',
  live: '--c-live',
  onLive: '--c-on-live',
  rival: '--c-rival',
  success: '--c-success',
  warning: '--c-warning',
  danger: '--c-danger',
  fontSans: '--font-club-sans',
  fontSerif: '--font-club-serif',
};

/** Variáveis CSS para aplicar no elemento raiz da área do clube. */
export function themeToCssVars(theme: ThemeTokens): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [key, name] of Object.entries(CSS_NAMES) as [keyof ThemeTokens, string][]) {
    vars[name] = theme[key];
  }
  return vars;
}

// ---------------------------------------------------------------------------
// Contraste WCAG 2.x

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Pares de cor realmente usados na interface e o mínimo AA de cada um. */
export const CONTRAST_PAIRS: [keyof ThemeTokens, keyof ThemeTokens, number][] = [
  ['text', 'bg', 4.5],
  ['text', 'surface', 4.5],
  ['text', 'surface2', 4.5],
  ['muted', 'bg', 4.5],
  ['muted', 'surface', 4.5],
  ['muted', 'surface2', 4.5],
  ['accent', 'bg', 4.5],
  ['accent', 'surface', 4.5],
  ['accentStrong', 'surface', 4.5],
  ['onAccent', 'accent', 4.5],
  ['onLive', 'live', 4.5],
  ['rival', 'surface', 3],
  ['success', 'surface', 4.5],
  ['warning', 'surface', 4.5],
  ['danger', 'surface', 4.5],
];

/** Lista os pares que não atingem o contraste mínimo. Vazio = tema aprovado. */
export function contrastFailures(theme: ThemeTokens): string[] {
  return CONTRAST_PAIRS.filter(([fg, bg, min]) => contrastRatio(theme[fg], theme[bg]) < min).map(
    ([fg, bg, min]) =>
      `${fg} sobre ${bg}: ${contrastRatio(theme[fg], theme[bg]).toFixed(2)} < ${min}`,
  );
}
