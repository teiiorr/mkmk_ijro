"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { IconCalendar, IconList } from "@tabler/icons-react";
import { Card } from "@/components/ui-biib/Card";
import { CalendarView } from "./calendar-view";
import { TaskRows, type TaskRowItem } from "./task-rows";

const VIEWS = [
  ["list", IconList],
  ["calendar", IconCalendar],
] as const;

/** Studiya kabinetidagi vazifalar: röyxat yoki oylik kalendar. */
export function TasksViewSwitcher({ tasks, hrefBase }: { tasks: TaskRowItem[]; hrefBase: string }) {
  const t = useTranslations("tasks.view");
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("list");

  return (
    <Card solid className="flex min-w-0 flex-col gap-4">
      <div className="flex justify-end">
        <div role="group" className="segmented max-sm:w-full">
          {VIEWS.map(([v, Icon]) => (
            <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} className="segment">
              <Icon className="size-5" stroke={1.75} aria-hidden />
              {t(v)}
            </button>
          ))}
        </div>
      </div>
      {view === "list" ? <TaskRows tasks={tasks} hrefBase={hrefBase} /> : <CalendarView tasks={tasks} hrefBase={hrefBase} />}
    </Card>
  );
}
