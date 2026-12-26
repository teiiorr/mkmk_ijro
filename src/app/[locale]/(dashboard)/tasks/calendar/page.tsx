import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Segmented, type SegmentedItem } from "@/components/ui-biib/Segmented";
import { MonthNav } from "@/components/calendar/month-nav";
import { CalendarLegend, MonthGrid } from "@/components/calendar/month-grid";
import { stateLegend, taskEvent, type EventsT } from "@/components/calendar/task-events";
import { requireUser } from "@/lib/session";
import { isOwner } from "@/lib/permissions/owner";
import { isTaskSupervisor } from "@/lib/permissions/task-supervisors";
import { todayTashkent } from "@/lib/my-work/buckets";
import { shortName } from "@/lib/names";
import { currentMonth, monthDays, monthTitle, parseMonth, shiftMonth } from "@/lib/calendar/month";
import { getControlCalendarTasks, type CalendarTask } from "@/server/queries/calendar";

type SP = Promise<Record<string, string | string[] | undefined>>;
type Scope = "given" | "all";

const SCROLL = "max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** Katakçaning ikkinçi qatori: asosiy ijroçi, boşqalar soni bilan ("Aliyev M. +2"). */
function assigneeLine(task: CalendarTask): string | null {
  if (!task.mainName) return null;
  const others = task.assigneeCount - 1;
  return others > 0 ? `${shortName(task.mainName)} +${others}` : shortName(task.mainName);
}

/**
 * Ijro kalendari: topşiriq nazoratçisi topşiriqlarni muddat
 * kuni böyiça holati bilan köradi. Rang: körilmagan, körildi, javob yuborildi, bajarildi,
 * muddati ötgan (qizil).
 */
export default async function TaskControlCalendarPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  if (!isOwner(me.email) && !(await isTaskSupervisor(me))) notFound();
  const locale = await getLocale();
  const t = await getTranslations();
  const sp = await searchParams;
  const month = parseMonth(sp.month);
  const scope: Scope = sp.scope === "all" ? "all" : "given";
  const { days, from, to } = monthDays(month);
  const tasks = await getControlCalendarTasks(from, to, scope === "given" ? me.id : null);

  const now = new Date();
  const tr = t as unknown as EventsT;
  const events = tasks.map((task) => taskEvent(task, { t: tr, subtitle: assigneeLine(task), now }));

  const href = (m: string, s: Scope = scope) => `/tasks/calendar?month=${m}&scope=${s}`;
  const scopeItems: SegmentedItem[] = [
    { href: href(month, "given"), active: scope === "given", label: t("tasks.controlCalendar.given") },
    { href: href(month, "all"), active: scope === "all", label: t("tasks.controlCalendar.all") },
  ];

  return (
    <div>
      <PageHeader
        title={t("tasks.controlCalendar.title")}
        tools={
          <div className={SCROLL}>
            <Segmented items={scopeItems} />
          </div>
        }
      />
      <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
        <MonthNav
          title={monthTitle(locale, month)}
          prevHref={href(shiftMonth(month, -1))}
          nextHref={href(shiftMonth(month, 1))}
          todayHref={month === currentMonth() ? null : href(currentMonth())}
          labels={{ today: t("calendar.today"), prev: t("calendar.prevMonth"), next: t("calendar.nextMonth") }}
        />
        <CalendarLegend items={stateLegend(tr, events, month)} />
        <MonthGrid
          locale={locale}
          month={month}
          days={days}
          today={todayTashkent()}
          events={events}
          labels={{ today: t("calendar.today"), empty: t("tasks.controlCalendar.empty"), more: (n) => t("calendar.more", { n }) }}
        />
      </div>
    </div>
  );
}
