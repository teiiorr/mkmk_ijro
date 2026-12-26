"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconChevronLeft as ChevronLeft, IconChevronRight as ChevronRight } from "@tabler/icons-react";
import { Heading } from "@/components/ui-biib/Heading";
import { Button } from "@/components/ui-biib/Button";
import { ARROW_CLASS } from "@/components/calendar/month-nav";
import { CalendarLegend, MonthGrid } from "@/components/calendar/month-grid";
import { stateLegend, taskEvent, type EventsT } from "@/components/calendar/task-events";
import { todayTashkent } from "@/lib/my-work/buckets";
import { currentMonth, monthDays, monthTitle, shiftMonth, tashkentDay } from "@/lib/calendar/month";

type Item = {
  id: string;
  title: string;
  status: string;
  deadline: Date | string | null;
  seen?: boolean;
  projectName?: string | null;
  fishkaNumbers?: { s: string; n: number }[] | null;
};

/** Röyxatdagi topşiriqlar oylik kalendarda: umumiy kalendar bilan bir xil ranglar va fishka. */
export function CalendarView({ tasks, hrefBase = "/tasks" }: { tasks: Item[]; hrefBase?: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const [month, setMonth] = useState(currentMonth);
  const { days } = monthDays(month);
  const tr = t as unknown as EventsT;
  const now = new Date();
  const events = tasks
    .filter((x) => x.deadline)
    .map((x) =>
      taskEvent(
        { ...x, seen: x.seen ?? true, date: tashkentDay(x.deadline!), fishka: x.fishkaNumbers },
        { t: tr, subtitle: x.projectName ?? null, now, hrefBase },
      ),
    );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading level={2}>{monthTitle(locale, month)}</Heading>
        <div className="flex items-center gap-1">
          {month !== currentMonth() && (
            <Button variant="ghost" size="40" onClick={() => setMonth(currentMonth())}>
              {t("calendar.today")}
            </Button>
          )}
          <button type="button" onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label={t("calendar.prevMonth")} className={ARROW_CLASS}>
            <ChevronLeft className="size-5" />
          </button>
          <button type="button" onClick={() => setMonth((m) => shiftMonth(m, 1))} aria-label={t("calendar.nextMonth")} className={ARROW_CLASS}>
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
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
  );
}
