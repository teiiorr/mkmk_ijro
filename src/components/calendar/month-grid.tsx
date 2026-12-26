import { IconFlag, IconUsers } from "@tabler/icons-react";
import { Link } from "@/i18n/navigation";
import { Card } from "@/components/ui-biib/Card";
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
  /** Fishka yorlığı ("Fishka №765"): bölsa sarlavha oldida qalin, bölmasa faqat sarlavha. */
  prefix?: string | null;
  subtitle?: string | null;
  href: string;
  /** Topşiriq holati rangi. Yöq bölsa (bosqiç, majlis) neytral katakça belgisi bilan. */
  color: string | null;
  /** Berilsa, katakça to'liq böyaladi va matn şu rangda (oçilmagan, muddati ötgan). */
  solidInk?: string | null;
  kind?: "stage" | "meeting";
  /** Siçqonça ustida körinadigan izoh (holat nomi). */
  hint?: string;
};

export type GridLabels = { today: string; empty: string; more: (n: number) => string };

const MAX_CHIPS = 3;

function Chip({ e, roomy = false }: { e: GridEvent; roomy?: boolean }) {
  const Icon = e.kind === "meeting" ? IconUsers : IconFlag;
  const tip = [e.prefix, e.title, e.subtitle, e.hint].filter(Boolean).join(", ");
  return (
    <Link
      href={e.href}
      title={tip}
      className={cn(
        "flex items-start gap-1.5 rounded-[var(--radius-s)] text-[var(--ink)] transition-opacity [@media(hover:hover)]:hover:opacity-80",
        roomy ? "px-2 py-1.5 text-[13px] leading-snug" : "px-1.5 py-0.5 text-[11px] leading-tight",
        // Bosqiç va majlis: holat rangi yöq, çegarali neytral katakça (topşiriq ranglari bilan aralaşmasin).
        !e.color && "border border-[var(--line)]",
      )}
      style={
        e.solidInk && e.color
          ? { backgroundColor: e.color, color: e.solidInk }
          : { backgroundColor: e.color ? `color-mix(in oklab, ${e.color} 16%, transparent)` : undefined }
      }
    >
      {e.color ? (
        <span
          className={cn("shrink-0 rounded-full", roomy ? "mt-1.5 size-2" : "mt-1 size-1.5")}
          style={{ backgroundColor: e.solidInk ?? e.color }}
        />
      ) : (
        <Icon className={cn("shrink-0 text-[var(--ink-3)]", roomy ? "mt-0.5 size-3.5" : "mt-px size-3")} aria-hidden />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {e.prefix && <span className={cn("font-bold tabular-nums", !e.solidInk && "text-[var(--tint)]")}>{e.prefix} </span>}
          {e.title}
        </span>
        {e.subtitle && <span className={cn("block truncate", e.solidInk ? "opacity-80" : "text-[var(--ink-3)]")}>{e.subtitle}</span>}
      </span>
    </Link>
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
      <Card bare solid className="hidden overflow-hidden sm:block">
        <div className="grid grid-cols-7 border-b border-[var(--line)]">
          {headers.map((w, i) => (
            <div key={i} className="px-1 py-2.5 text-center t-micro font-medium text-[var(--ink-3)]">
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
              <div key={d} className={cn("min-h-[112px] min-w-0 p-1.5", inMonth ? "bg-[var(--surface)]" : "bg-[var(--surface-2)]")}>
                <div className="mb-1 flex items-center justify-end">
                  <span
                    className={cn(
                      "grid size-6 place-items-center rounded-full text-xs tabular-nums",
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
                        <Chip key={e.key} e={e} roomy />
                      ))}
                    </DayOverflow>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Mobil: hodisalar kun böyiça */}
      <div className="sm:hidden">
        {agendaDays.length === 0 ? (
          <Card className="py-12 text-center t-small text-[var(--ink-3)]">{labels.empty}</Card>
        ) : (
          <div className="flex flex-col gap-5">
            {agendaDays.map((d) => (
              <div key={d}>
                <div className="mb-2 flex items-baseline gap-2">
                  <span className="text-lg font-semibold tabular-nums text-[var(--ink)]">{Number(d.slice(8, 10))}</span>
                  <span className="t-small text-[var(--ink-2)]">{weekdayLong(locale, d)}</span>
                  {d === today && (
                    <span className="rounded-full bg-[var(--tint)] px-2 py-0.5 text-[11px] font-medium text-on-tint">{labels.today}</span>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  {byDay.get(d)!.map((e) => (
                    <Chip key={e.key} e={e} roomy />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

/** Rang izohi: kalendar ustida, har bir holat nomi va (berilsa) shu oydagi soni. */
export function CalendarLegend({ items }: { items: { color: string; label: string; count?: number }[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {items.map((it) => (
        <li key={it.label} className="inline-flex items-center gap-1.5 t-small text-[var(--ink-2)]">
          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: it.color }} aria-hidden />
          {it.label}
          {it.count != null && <span className="tabular-nums text-[var(--ink-3)]">{it.count}</span>}
        </li>
      ))}
    </ul>
  );
}
