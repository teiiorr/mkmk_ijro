import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { MonthNav } from "@/components/calendar/month-nav";
import { CalendarLegend, MonthGrid, type GridEvent } from "@/components/calendar/month-grid";
import { stateLegend, taskEvent, type EventsT } from "@/components/calendar/task-events";
import { requireUser } from "@/lib/session";
import { todayTashkent } from "@/lib/my-work/buckets";
import { currentMonth, monthDays, monthTitle, parseMonth, shiftMonth } from "@/lib/calendar/month";
import { getCalendarEvents } from "@/server/queries/calendar";

type SP = Promise<Record<string, string | string[] | undefined>>;

/**
 * Umumiy kalendar: xodimning öz topşiriqlari (holat ranglari bilan), bosqiç muddatlari va
 * majlislar. Begona topşiriqlar bu yerda körinmaydi.
 */
export default async function CalendarPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const locale = await getLocale();
  const t = await getTranslations();
  const month = parseMonth((await searchParams).month);
  const { days, from, to } = monthDays(month);
  const { tasks, markers } = await getCalendarEvents(from, to, me.id);

  const now = new Date();
  const tr = t as unknown as EventsT;
  const taskEvents = tasks.map((task) => taskEvent(task, { t: tr, subtitle: task.projectName, now }));
  const events: GridEvent[] = [
    ...taskEvents,
    ...markers.map((m, i) => ({ key: `m-${i}`, date: m.date, title: m.title, subtitle: m.subtitle, href: m.href, color: null, kind: m.type })),
  ];

  return (
    <div>
      <PageHeader title={t("calendar.title")} />
      <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
        <MonthNav
          title={monthTitle(locale, month)}
          prevHref={`/calendar?month=${shiftMonth(month, -1)}`}
          nextHref={`/calendar?month=${shiftMonth(month, 1)}`}
          todayHref={month === currentMonth() ? null : "/calendar"}
          labels={{ today: t("calendar.today"), prev: t("calendar.prevMonth"), next: t("calendar.nextMonth") }}
        />
        <CalendarLegend items={stateLegend(tr)} />
        <MonthGrid
          locale={locale}
          month={month}
          days={days}
          today={todayTashkent()}
          events={events}
          labels={{ today: t("calendar.today"), empty: t("calendar.empty"), more: (n) => t("calendar.more", { n }) }}
        />
      </div>
    </div>
  );
}
