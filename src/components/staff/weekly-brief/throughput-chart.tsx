"use client";
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Section } from "@/components/ui-biib/Section";
import { Card } from "@/components/ui-biib/Card";
import { cn } from "@/lib/utils";
import { shortDay, type ThroughputMetric } from "@/lib/reports/weekly-brief-core";
import { listWeeklyDepartmentTasks } from "@/server/actions/weekly-brief";
import {
  DepartmentTasksDialog,
  type DepartmentTasksState,
  type DepartmentTasksTarget,
} from "./department-tasks-dialog";

type DepartmentRow = {
  departmentId: string | null;
  department: string | null;
  created: number;
  completed: number;
  overdue: number;
};

function ChartSkeleton() {
  return <div className="skeleton-shimmer h-[240px] w-full rounded-[var(--radius-card)]" />;
}

// recharts ogʻir — grafik boʻlagi faqat mijozda, paint'dan keyin yuklanadi.
const ThroughputChartInner = dynamic(() => import("./throughput-chart-inner").then((m) => m.ThroughputChartInner), {
  ssr: false,
  loading: () => <ChartSkeleton />,
});

/**
 * Topshiriqlar oqimi: hafta kunlari boʻyicha yaratilgan va bajarilgan topshiriqlar
 * (recharts LineChart) + boʻlimlar kesimidagi jadval. BIIB: seksiya sarlavhasi + sarhisob
 * meta, oyna karta ichida grafik, boʻlimlar jadvali qattiq kartada.
 */
export function ThroughputChart({
  weekStart,
  days,
  byDepartment,
}: {
  weekStart: string;
  days: { date: string; created: number; completed: number }[];
  byDepartment: DepartmentRow[];
}) {
  const t = useTranslations("staffX.weeklyBrief");
  const [target, setTarget] = useState<DepartmentTasksTarget | null>(null);
  const [list, setList] = useState<DepartmentTasksState>({ status: "loading" });
  // Tez-tez boshqa raqamni bossa, kechikib kelgan eski javob yangi roʻyxat ustiga yozilmasin.
  const requestId = useRef(0);

  async function load(next: DepartmentTasksTarget) {
    const id = ++requestId.current;
    setTarget(next);
    setList({ status: "loading" });
    try {
      const res = await listWeeklyDepartmentTasks({ weekStart, departmentId: next.departmentId, metric: next.metric });
      if (id !== requestId.current) return;
      setList(res.ok ? { status: "ready", tasks: res.tasks, truncated: res.truncated } : { status: "error" });
    } catch {
      if (id === requestId.current) setList({ status: "error" });
    }
  }

  function close() {
    requestId.current++;
    setTarget(null);
  }

  const cell = (d: DepartmentRow, metric: ThroughputMetric) => (
    <CountButton
      value={d[metric]}
      label={t("deptTasks.open", { metric: t(metric), department: d.department ?? t("noDepartment") })}
      onClick={() => load({ departmentId: d.departmentId, department: d.department, metric })}
    />
  );
  const rows = days.map((d) => ({ label: shortDay(d.date), created: d.created, completed: d.completed }));
  const totalCreated = days.reduce((s, d) => s + d.created, 0);
  const totalCompleted = days.reduce((s, d) => s + d.completed, 0);
  const hasActivity = totalCreated + totalCompleted > 0;

  const meta = (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
      <span className="text-[var(--tint)]">
        {t("created")}: {totalCreated}
      </span>
      <span className="text-[var(--success)]">
        {t("completed")}: {totalCompleted}
      </span>
    </span>
  );

  return (
    <Section title={t("throughput")} meta={meta}>
      {!hasActivity && byDepartment.length === 0 ? (
        <Card>
          <p className="py-6 text-center t-small text-[var(--ink-3)]">{t("noTasks")}</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {rows.length > 0 && (
            <Card>
              {/* Tor ekranda 7 nuqta ezilmasligi uchun gorizontal suriladi. */}
              <div className="-mx-1 overflow-x-auto px-1">
                <div className="min-w-[420px]">
                  <ThroughputChartInner rows={rows} labels={{ created: t("created"), completed: t("completed") }} />
                </div>
              </div>
            </Card>
          )}

          {byDepartment.length > 0 && (
            <Card solid bare className="overflow-hidden">
              <h3 className="px-5 pt-5 t-label text-[var(--ink-2)] sm:px-6 sm:pt-6">{t("byDepartment")}</h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead className="bg-[var(--surface-2)] text-left t-micro text-[var(--ink-3)]">
                    <tr>
                      <th className="px-5 py-2.5 font-semibold sm:px-6">{t("department")}</th>
                      <th className="px-4 py-2.5 text-right font-semibold">{t("created")}</th>
                      <th className="px-4 py-2.5 text-right font-semibold">{t("completed")}</th>
                      <th className="px-5 py-2.5 text-right font-semibold sm:px-6">{t("overdue")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byDepartment.map((d, i) => (
                      <tr key={d.departmentId ?? `none-${i}`} className="border-t border-[var(--line)]">
                        <td className="max-w-[280px] truncate px-5 py-2.5 font-medium text-[var(--ink)] sm:px-6" title={d.department ?? undefined}>
                          {d.department ?? <span className="text-[var(--ink-3)]">{t("noDepartment")}</span>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-[var(--ink-2)]">{cell(d, "created")}</td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-[var(--success)]">
                          {cell(d, "completed")}
                        </td>
                        <td
                          className={cn(
                            "whitespace-nowrap px-5 py-2.5 text-right font-semibold tabular-nums sm:px-6",
                            d.overdue > 0 ? "text-[var(--danger)]" : "text-[var(--ink-3)]"
                          )}
                        >
                          {cell(d, "overdue")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
      <DepartmentTasksDialog
        target={target}
        state={list}
        weekStart={weekStart}
        onClose={close}
        onRetry={() => target && load(target)}
      />
    </Section>
  );
}

/** Jadvaldagi raqam: noldan katta boʻlsa roʻyxatni ochadigan tugma, nol — oddiy matn. */
function CountButton({ value, label, onClick }: { value: number; label: string; onClick: () => void }) {
  if (value <= 0) return <>{value}</>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="-mx-1.5 -my-0.5 rounded-[6px] px-1.5 py-0.5 font-[inherit] tabular-nums underline decoration-current/30 decoration-dotted underline-offset-4 transition-colors duration-200 hover:bg-[var(--surface-2)] hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--tint)]"
    >
      {value}
    </button>
  );
}
