import { IconCalendarOff, IconFlag, IconMovie } from "@tabler/icons-react";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui-biib/Card";
import { Line } from "@/components/ui-biib/Line";
import { Rows, Row, RowText } from "@/components/ui-biib/Rows";
import { Section } from "@/components/ui-biib/Section";
import { Status } from "@/components/ui-biib/Status";
import { DayOverflow } from "@/components/calendar/day-overflow";
import { weekdayHeaders, weekdayLong } from "@/lib/calendar/month";
import { cn } from "@/lib/utils";

/**
 * Oylik kalendar töri: serverdagi sahifalar va brauzerdagi körinişlar uçun bitta çizma.
 * Hook işlatmaydi, şuning uçun ikkala muhitda ham render bölaveradi.
 */
export type GridEvent = {
  key: string;
  /** Toshkent kuni, "YYYY-MM-DD". */
  date: string;
  title: string;
  subtitle?: string | null;
  href: string;
  /** Topşiriq holati rangi. Yöq bölsa (loyiha, bosqiç) neytral katakça belgisi bilan. */
  color: string | null;
  /** Berilsa, katakça to'liq böyaladi va matn şu rangda (oçilmagan, muddati ötgan). */
  solidInk?: string | null;
  kind?: "stage" | "project";
  /** Siçqonça ustida körinadigan izoh (holat nomi). */
  hint?: string;
};

export type GridLabels = { today: string; empty: string; more: (n: number) => string };

const MAX_CHIPS = 3;

function Chip({ e }: { e: GridEvent }) {
  const Icon = e.kind === "project" ? IconMovie : IconFlag;
  return (
    <Link
      href={e.href}
      title={[e.title, e.subtitle, e.hint].filter(Boolean).join(", ")}
      className={cn("flex min-h-8 items-center gap-1.5 rounded-[var(--radius-s)] px-2 t-small text-[var(--ink)]", !e.color && "border border-[var(--line)] bg-[var(--surface-2)]")}
      style={e.solidInk && e.color ? { backgroundColor: e.color, color: e.solidInk } : { backgroundColor: e.color ? `color-mix(in oklab, ${e.color} 16%, transparent)` : undefined }}
    >
      {e.color ? (
        <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: e.solidInk ?? e.color }} />
      ) : (
        <Icon aria-hidden className="size-4 shrink-0 text-[var(--accent-text)]" stroke={1.75} />
      )}
      <Line still className="font-medium">{e.title}</Line>
    </Link>
  );
}

/** Kun röyxatidagi qator: telefonda va katakka sığmagan kunlar oynasida. */
function EventRow({ e }: { e: GridEvent }) {
  const Icon = e.kind === "project" ? IconMovie : IconFlag;
  return (
    <Row href={e.href}>
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-[var(--surface-2)] text-[var(--accent-text)]">
        {e.color ? <span className="size-3 rounded-full" style={{ backgroundColor: e.color }} /> : <Icon size={22} stroke={1.75} />}
      </span>
      <RowText title={e.title} sub={[e.subtitle, e.hint].filter(Boolean).join(", ")} />
    </Row>
  );
}

export function MonthGrid({
  locale,
  month,
  days,
  today,
  events,
  labels,
}: {
  locale: string;
  month: string;
  days: string[];
  today: string;
  events: GridEvent[];
  labels: GridLabels;
}) {
  const byDay = new Map<string, GridEvent[]>();
  for (const e of events) {
    const list = byDay.get(e.date);
    if (list) list.push(e);
    else byDay.set(e.date, [e]);
  }
  const headers = weekdayHeaders(locale);
  // Mobil kun tartibi: faqat şu oyning hodisali kunlari.
  const agendaDays = days.filter((d) => d.startsWith(month) && byDay.has(d));
  const dayLabel = (d: string) => `${Number(d.slice(8, 10))}, ${weekdayLong(locale, d)}`;

  return (
    <>
      {/* Ish stoli: töla tör */}
      <Card bare className="hidden overflow-hidden sm:block">
        <div className="grid grid-cols-7 border-b border-[var(--line)]">
          {headers.map((w, i) => (
            <div key={i} className="px-1 py-3 text-center t-small font-medium text-[var(--ink-3)]">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px bg-[var(--line)]">
          {days.map((d) => {
            const inMonth = d.startsWith(month);
            const list = byDay.get(d) ?? [];
            const hidden = list.slice(MAX_CHIPS);
            return (
              <div key={d} className={cn("min-h-[8.5rem] min-w-0 p-1.5", inMonth ? "bg-[var(--surface)]" : "bg-[var(--surface-2)]")}>
                <div className="mb-1 flex items-center justify-end">
                  <span
                    className={cn(
                      "grid size-8 place-items-center rounded-full tabular-nums",
                      d === today
                        ? "bg-[var(--tint)] font-semibold text-on-tint"
                        : inMonth
                          ? "text-[var(--ink-2)]"
                          : "text-[var(--ink-3)]",
                    )}
                  >
                    {Number(d.slice(8, 10))}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  {list.slice(0, MAX_CHIPS).map((e) => (
                    <Chip key={e.key} e={e} />
                  ))}
                  {hidden.length > 0 && (
                    <DayOverflow count={hidden.length} dayLabel={dayLabel(d)} label={labels.more(hidden.length)}>
                      {list.map((e) => (
                        <Chip key={e.key} e={e} />
                      ))}
                    </DayOverflow>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Telefon: hodisalar kun böyiça */}
      <div className="stagger flex flex-col gap-6 sm:hidden">
        {agendaDays.length === 0 && (
          <Card>
            <EmptyState icon={IconCalendarOff} title={labels.empty} />
          </Card>
        )}
        {agendaDays.map((d) => (
          <Section key={d} title={dayLabel(d)} action={d === today ? <Status tone="info">{labels.today}</Status> : undefined}>
            <Card>
              <Rows>
                {byDay.get(d)!.map((e) => (
                  <EventRow key={e.key} e={e} />
                ))}
              </Rows>
            </Card>
          </Section>
        ))}
      </div>
    </>
  );
}

/** Rang izohi: kalendar ustida, har bir topşiriq holatining nomi. */
export function CalendarLegend({ items }: { items: { color: string; label: string }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {items.map((it) => (
        <li key={it.label} className="inline-flex items-center gap-1.5 t-small text-[var(--ink-2)]">
          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: it.color }} aria-hidden />
          {it.label}
        </li>
      ))}
    </ul>
  );
}
