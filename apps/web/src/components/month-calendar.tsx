import Link from 'next/link';

export interface CalendarItem {
  id: string;
  type: string;
  title: string;
  starts_at: string;
}

const TZ_OFFSET = '-03:00'; // João Pessoa, sem horário de verão
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const TYPE_CLASS: Record<string, string> = {
  jogo: 'border-l-accent',
  treino: 'border-l-muted',
  reuniao: 'border-l-line',
  outro: 'border-l-line',
};

/** "2027-03" válido ou o mês atual em João Pessoa. */
export function parseMonth(value: string | undefined): { year: number; month: number } {
  const m = /^(\d{4})-(\d{2})$/.exec(value ?? '');
  if (m) {
    const month = Number(m[2]);
    if (month >= 1 && month <= 12) return { year: Number(m[1]), month };
  }
  const now = new Date(Date.now() - 3 * 3600 * 1000);
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
}

export function monthRange({ year, month }: { year: number; month: number }) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
  const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  return {
    startIso: `${year}-${pad(month)}-01T00:00:00${TZ_OFFSET}`,
    endIso: `${next.year}-${pad(next.month)}-01T00:00:00${TZ_OFFSET}`,
    key: (d: { year: number; month: number }) => `${d.year}-${pad(d.month)}`,
    next,
    prev,
  };
}

/** Dia (1..31) do evento no fuso do clube. */
function localDay(iso: string): number {
  return new Date(new Date(iso).getTime() - 3 * 3600 * 1000).getUTCDate();
}
function localTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Fortaleza',
  });
}

export function MonthCalendar({
  slug,
  year,
  month,
  items,
}: {
  slug: string;
  year: number;
  month: number;
  items: CalendarItem[];
}) {
  const range = monthRange({ year, month });
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (number | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);
  const byDay = new Map<number, CalendarItem[]>();
  for (const it of items) {
    const d = localDay(it.starts_at);
    byDay.set(d, [...(byDay.get(d) ?? []), it]);
  }
  const today = new Date(Date.now() - 3 * 3600 * 1000);
  const isToday = (d: number) =>
    today.getUTCFullYear() === year &&
    today.getUTCMonth() + 1 === month &&
    today.getUTCDate() === d;
  const raw = new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const label = raw.charAt(0).toUpperCase() + raw.slice(1);
  const nav = 'inline-flex min-h-11 items-center px-3 text-sm text-muted hover:text-text';

  return (
    <section aria-label={`Calendário de ${label}`} className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">{label}</h2>
        <nav aria-label="Trocar mês" className="flex">
          <Link href={`/${slug}/calendario?mes=${range.key(range.prev)}`} className={nav}>
            ← Anterior
          </Link>
          <Link href={`/${slug}/calendario`} className={nav}>
            Hoje
          </Link>
          <Link href={`/${slug}/calendario?mes=${range.key(range.next)}`} className={nav}>
            Próximo →
          </Link>
        </nav>
      </div>
      <div className="grid grid-cols-7 border-l border-t border-line" role="grid">
        {WEEKDAYS.map((w) => (
          <div
            key={w}
            role="columnheader"
            className="eyebrow border-b border-r border-line bg-surface px-2 py-1.5"
          >
            {w}
          </div>
        ))}
        {cells.map((d, i) => (
          <div
            key={i}
            role="gridcell"
            className={`min-h-24 border-b border-r border-line p-1.5 ${d ? 'bg-surface' : 'bg-bg'}`}
          >
            {d && (
              <>
                <span
                  className={`inline-flex size-6 items-center justify-center text-xs tabular-nums ${
                    isToday(d)
                      ? 'rounded-full bg-accent font-semibold text-on-accent'
                      : 'text-muted'
                  }`}
                >
                  {d}
                </span>
                <ul className="mt-1 flex flex-col gap-1">
                  {(byDay.get(d) ?? []).map((it) => (
                    <li
                      key={it.id}
                      className={`border-l-2 bg-surface-2 px-1.5 py-0.5 text-xs leading-tight ${TYPE_CLASS[it.type] ?? 'border-l-line'}`}
                    >
                      <span className="tabular-nums text-muted">{localTime(it.starts_at)}</span>{' '}
                      {it.title}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
