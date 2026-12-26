"use client";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { TaskNumbers } from "@/components/tasks/task-numbers";
import { numericDay, weekRangeLabel, type ThroughputMetric } from "@/lib/reports/weekly-brief-core";
import type { WeeklyDepartmentTask } from "@/server/queries/weekly-brief";

export type DepartmentTasksTarget = {
  departmentId: string | null;
  department: string | null;
  metric: ThroughputMetric;
};

export type DepartmentTasksState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; tasks: WeeklyDepartmentTask[]; truncated: boolean };

/**
 * "Boʻlimlar kesimida" jadvalidagi raqam ortidagi topshiriqlar. Maʼlumotni ota komponent
 * yuklaydi (bosilgan zahoti), bu yerda faqat holatlar chiziladi.
 */
export function DepartmentTasksDialog({
  target,
  state,
  weekStart,
  onClose,
  onRetry,
}: {
  target: DepartmentTasksTarget | null;
  state: DepartmentTasksState;
  weekStart: string;
  onClose: () => void;
  onRetry: () => void;
}) {
  const t = useTranslations("staffX.weeklyBrief");

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl gap-4">
        {target && (
          <>
            <DialogHeader className="pr-12">
              <DialogTitle className="break-words">{target.department ?? t("noDepartment")}</DialogTitle>
              <DialogDescription>
                {t(target.metric)}, {weekRangeLabel(weekStart)}
              </DialogDescription>
            </DialogHeader>
            <DialogBody state={state} metric={target.metric} onRetry={onRetry} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DialogBody({ state, metric, onRetry }: { state: DepartmentTasksState; metric: ThroughputMetric; onRetry: () => void }) {
  const t = useTranslations("staffX.weeklyBrief.deptTasks");

  if (state.status === "loading") {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton-shimmer h-[60px] rounded-[var(--radius-control)]" />
        ))}
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="t-small text-[var(--danger)]">{t("loadError")}</p>
        <Button variant="ghost" size="40" onClick={onRetry}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  const { tasks, truncated } = state;
  // Jadvaldagi raqam shu roʻyxatdan sanaladi; boʻsh roʻyxat faqat oraliqda topshiriq yopilgan/oʻchirilgan boʻlsa chiqadi.
  if (tasks.length === 0) return <p className="py-2 t-small text-[var(--ink-3)]">{t("empty")}</p>;
  return (
    <div className="flex flex-col gap-3">
      <ul className="-mx-6 border-y border-[var(--line)]">
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} metric={metric} />
        ))}
      </ul>
      {truncated && <p className="t-small text-[var(--ink-3)]">{t("truncated", { count: tasks.length })}</p>}
    </div>
  );
}

function TaskRow({ task, metric }: { task: WeeklyDepartmentTask; metric: ThroughputMetric }) {
  const t = useTranslations("staffX.weeklyBrief.deptTasks");
  const tAll = useTranslations();

  // Har bir ustunda oʻsha ustunni tushuntiradigan sana: yaratilgan — qachon berilgan,
  // bajarilgan — qachon yopilgan, kechikkan — muddat (necha kun oʻtgani oʻngda).
  const when =
    metric === "created"
      ? t("createdOn", { date: numericDay(task.createdOn) })
      : metric === "completed"
        ? t("completedOn", { date: numericDay(task.completedOn) })
        : t("deadline", { date: numericDay(task.deadline) });

  return (
    <li className="border-t border-[var(--line)] first:border-t-0">
      <Link
        href={`/tasks/${task.id}`}
        className="flex items-start gap-4 px-6 py-3 transition-colors duration-200 hover:bg-[var(--surface-2)] focus-visible:bg-[var(--surface-2)] focus-visible:outline-none"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <TaskNumbers fishka={task.fishka} />
          <span className="line-clamp-2 break-words font-semibold leading-snug text-[var(--ink)]">{task.title}</span>
          <span className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 t-small text-[var(--ink-3)]">
            <span className="truncate">{task.assignee}</span>
            <span className="whitespace-nowrap tabular-nums">{when}</span>
            {metric === "created" && task.deadline && (
              <span className="whitespace-nowrap tabular-nums">{t("deadline", { date: numericDay(task.deadline) })}</span>
            )}
            <span className="whitespace-nowrap">{tAll(`tasks.status.${task.status}` as "tasks.status.todo")}</span>
          </span>
        </div>
        {task.lateDays != null && (
          <span className="shrink-0 whitespace-nowrap pt-0.5 t-small font-semibold tabular-nums text-[var(--danger)]">
            {t("lateDays", { count: task.lateDays })}
          </span>
        )}
      </Link>
    </li>
  );
}
