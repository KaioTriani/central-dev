import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';

/**
 * Componentes base. Classes Tailwind mapeadas para os tokens do tema
 * (bg, surface, surface-2, line, text, muted, accent...), definidos em apps/web/src/app/globals.css.
 */

function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

// ---------------------------------------------------------------------------
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** lg = alvo de toque grande para uso em campo (56 px) */
  size?: 'md' | 'lg';
  icon?: ReactNode;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-strong',
  secondary: 'bg-surface-2 text-text border border-line hover:border-muted',
  ghost: 'text-text hover:bg-surface-2',
  danger: 'bg-surface-2 text-danger border border-danger/40 hover:border-danger',
};

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-[4px] font-semibold uppercase tracking-[0.06em]',
        'transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-ring',
        size === 'lg' ? 'min-h-14 px-6 text-base' : 'min-h-11 px-4 text-sm',
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
export type Tone = 'neutral' | 'accent' | 'live' | 'success' | 'warning' | 'danger' | 'demo';

const TONES: Record<Tone, string> = {
  neutral: 'border-line text-muted',
  accent: 'border-accent/50 text-accent',
  live: 'border-transparent bg-live text-on-live',
  success: 'border-success/50 text-success',
  warning: 'border-warning/50 text-warning',
  danger: 'border-danger/50 text-danger',
  demo: 'border-warning bg-warning text-[#111]',
};

/** Selo de status. Sempre com texto: a cor nunca é a única informação. */
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5',
        'text-[11px] font-semibold uppercase leading-5 tracking-[0.08em]',
        TONES[tone],
      )}
    >
      {tone === 'live' && (
        <span aria-hidden className="live-dot size-1.5 rounded-full bg-current" />
      )}
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------
export interface StatProps {
  label: string;
  /** null = sem dado. Mostra "n/d", nunca zero inventado. */
  value: number | string | null;
  unit?: string | undefined;
  hint?: string | undefined;
  size?: 'md' | 'xl';
}

/** Número grande e legível, com rótulo. */
export function Stat({ label, value, unit, hint, size = 'md' }: StatProps) {
  const empty = value === null || value === '';
  return (
    <div className="flex flex-col gap-1">
      <span className="eyebrow">{label}</span>
      <span
        className={cx(
          'font-display font-semibold leading-none tabular-nums',
          size === 'xl' ? 'text-6xl' : 'text-3xl',
          empty ? 'text-muted' : 'text-text',
        )}
      >
        {empty ? 'n/d' : value}
        {!empty && unit && <span className="ml-1 text-base font-medium text-muted">{unit}</span>}
      </span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  );
}

// ---------------------------------------------------------------------------
export function Panel({
  title,
  actions,
  children,
  className,
}: {
  title?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('rounded-[4px] border border-line bg-surface', className)}>
      {(title || actions) && (
        <header className="flex min-h-12 items-center justify-between gap-3 border-b border-line px-4">
          {title && <h2 className="eyebrow text-text">{title}</h2>}
          {actions}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

// ---------------------------------------------------------------------------
export interface Column<Row> {
  key: string;
  header: string;
  render: (row: Row) => ReactNode;
  align?: 'left' | 'right';
  /** some em telas estreitas */
  hideOnMobile?: boolean;
}

export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  caption,
  empty,
}: {
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  caption: string;
  empty?: ReactNode;
}) {
  if (rows.length === 0 && empty) return <>{empty}</>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-line">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cx(
                  'eyebrow h-9 px-3 font-semibold',
                  c.align === 'right' ? 'text-right' : 'text-left',
                  c.hideOnMobile && 'hidden md:table-cell',
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-b border-line/60 even:bg-surface-2/50">
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cx(
                    'h-11 px-3',
                    c.align === 'right' && 'text-right tabular-nums',
                    c.hideOnMobile && 'hidden md:table-cell',
                  )}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
}

export function Field({ label, hint, error, className, id, ...rest }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={inputId} className="eyebrow text-text">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(
          'min-h-11 rounded-[4px] border bg-surface-2 px-3 text-base text-text placeholder:text-muted focus-ring',
          error ? 'border-danger' : 'border-line',
        )}
        {...rest}
      />
      {error ? (
        <span id={`${inputId}-error`} className="text-sm text-danger">
          {error}
        </span>
      ) : (
        hint && (
          <span id={`${inputId}-hint`} className="text-sm text-muted">
            {hint}
          </span>
        )
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
/** Estado vazio com orientação. Usado em vez de qualquer número de exemplo. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-3 border border-dashed border-line px-5 py-6">
      <p className="font-display text-lg font-semibold text-text">{title}</p>
      {children && <div className="max-w-prose text-sm text-muted">{children}</div>}
      {action}
    </div>
  );
}

// ---------------------------------------------------------------------------
/** Faixa obrigatória no tenant Clube Demo (princípio 1: nada inventado como se fosse real). */
export function DemoBanner() {
  return (
    <div
      role="note"
      className="flex items-center justify-center gap-3 bg-warning px-4 py-1.5 text-center text-xs font-semibold uppercase tracking-[0.1em] text-[#111]"
    >
      Demonstração · todos os dados deste clube são sintéticos
    </div>
  );
}
