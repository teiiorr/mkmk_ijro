import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui-biib/Button";
import { BackToProjects } from "@/components/layout/nav/ProjectSections";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { MonthNav } from "@/components/calendar/month-nav";
import { CalendarLegend, MonthGrid, type GridEvent } from "@/components/calendar/month-grid";
import { stateLegend, taskEvent, type EventsT } from "@/components/calendar/task-events";
import { requireUser } from "@/lib/session";
import { todayTashkent } from "@/lib/my-work/buckets";
import { currentMonth, monthDays, monthTitle, parseMonth, shiftMonth } from "@/lib/calendar/month";
import { getCalendarEvents } from "@/server/queries/calendar";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Loyihalar kalendari: loyiha va bosqiç muddatlari, xodim studiyalarga bergan topşiriqlar. */
export default async function CalendarPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const locale = await getLocale();
  const t = await getTranslations();
  const month = parseMonth((await searchParams).month);
  const { days, from, to } = monthDays(month);
  const { tasks, markers } = await getCalendarEvents(from, to, me.id);

  const now = new Date();
  const tr = t as unknown as EventsT;
  const events: GridEvent[] = [
    ...markers.map((m) => ({
      key: m.key,
      date: m.date,
      title: m.title,
      subtitle: m.type === "project" ? t("calendar.projectDeadline") : m.subtitle,
      href: m.href,
      color: null,
      kind: m.type,
    })),
    ...tasks.map((task) => taskEvent(task, { t: tr, subtitle: task.projectName, now, hrefBase: "/contractors/tasks" })),
  ];

  return (
    <div>
      <PageHeader
        back={<BackToProjects />}
        title={t("calendar.title")}
        actions={
          month !== currentMonth() && (
            <Button asChild variant="glass">
              <Link href="/calendar">{t("calendar.today")}</Link>
            </Button>
          )
        }
        tools={
          <MonthNav
            title={monthTitle(locale, month)}
            prev={{ href: `/calendar?month=${shiftMonth(month, -1)}`, label: t("calendar.prevMonth") }}
            next={{ href: `/calendar?month=${shiftMonth(month, 1)}`, label: t("calendar.nextMonth") }}
          />
        }
      />
      <div className="flex min-w-0 flex-col gap-5">
        {/* Ranglar faqat topşiriqlarga tegişli: ular bölmasa, izoh ham kerak emas. */}
        {tasks.length > 0 && <CalendarLegend items={stateLegend(tr)} />}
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
