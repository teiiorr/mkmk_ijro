"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui-biib/Button";
import { MonthNav } from "@/components/calendar/month-nav";
import { CalendarLegend, MonthGrid } from "@/components/calendar/month-grid";
import { stateLegend, taskEvent, type EventsT } from "@/components/calendar/task-events";
import { todayTashkent } from "@/lib/my-work/buckets";
import { currentMonth, monthDays, monthTitle, shiftMonth, tashkentDay } from "@/lib/calendar/month";
import type { TaskRowItem } from "./task-rows";

/** Röyxatdagi topşiriqlar oylik kalendarda: umumiy kalendar bilan bir xil ranglar. */
export function CalendarView({ tasks, hrefBase }: { tasks: TaskRowItem[]; hrefBase: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const [month, setMonth] = useState(currentMonth);
  const { days } = monthDays(month);
  const tr = t as unknown as EventsT;
  const now = new Date();
  const events = tasks
    .filter((x) => x.deadline)
    .map((x) =>
      taskEvent({ ...x, date: tashkentDay(x.deadline!) }, { t: tr, subtitle: x.projectName, now, hrefBase }),
    );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <MonthNav
          title={monthTitle(locale, month)}
          prev={{ label: t("calendar.prevMonth"), onClick: () => setMonth((m) => shiftMonth(m, -1)) }}
          next={{ label: t("calendar.nextMonth"), onClick: () => setMonth((m) => shiftMonth(m, 1)) }}
        />
        {month !== currentMonth() && (
          <Button variant="glass" className="ml-auto" onClick={() => setMonth(currentMonth())}>
            {t("calendar.today")}
          </Button>
        )}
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
