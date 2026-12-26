"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { IconCheck, IconChevronDown, IconChevronRight, IconChevronUp, IconLock, IconPlayerPlayFilled } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { formatDate } from "@/lib/dates";
import { stageProgress } from "@/lib/projects/progress";
import { shortName } from "@/lib/names";
import { cn } from "@/lib/utils";
import { Line } from "@/components/ui-biib/Line";

export type StagePathItem = {
  id: string;
  orderIndex: number;
  name: string;
  status: string; // 'locked' | 'active' | 'completed'
  plannedDeadline?: string | null;
  responsibleName?: string | null;
};

/**
 * Bosqiçlar: nechta tugagani, hozirgisi katta qatorda, qolganlari tugma ostida.
 * Qatorni bosiş bosqiç sahifasini oçadi (hujjatlar, tölovlar, tekşiruv).
 */
export function StagePath({ projectId, stages, basePath = "/projects" }: { projectId: string; stages: StagePathItem[]; basePath?: string }) {
  const t = useTranslations("projects.stagePath");
  const locale = useLocale();
  const listId = useId();
  const [open, setOpen] = useState(false);

  const done = stages.filter((s) => s.status === "completed").length;
  const active = stages.find((s) => s.status === "active");
  const percent = stageProgress(stages);
  const href = (id: string) => `${basePath}/${projectId}/stages/${id}`;
  const meta = (s: StagePathItem) => [shortName(s.responsibleName), s.plannedDeadline ? formatDate(s.plannedDeadline, locale) : null].filter(Boolean).join(", ");

  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <Line className="text-[var(--ink-2)]">{t("count", { done, total: stages.length })}</Line>
        <p className="t-h4 tabular-nums text-[var(--ink)]">{percent}%</p>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--surface-2)]" aria-hidden>
        {percent > 0 && <div className="bar-fill h-full rounded-full bg-[var(--success)]" style={{ width: `${percent}%` }} />}
      </div>

      {active && (
        <Link href={href(active.id)} className="pressable mt-4 flex min-h-[4.25rem] items-center gap-3 rounded-[var(--radius-control)] border border-[var(--line-strong)] p-3">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-[var(--surface-2)] text-[var(--accent-text)]">
            <IconPlayerPlayFilled className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="t-small block text-[var(--ink-3)]">{t("now")}</span>
            <Line className="font-medium text-[var(--ink)]">{active.name}</Line>
            {meta(active) && <Line className="t-small text-[var(--ink-2)]">{meta(active)}</Line>}
          </span>
          <IconChevronRight aria-hidden className="size-5 shrink-0 text-[var(--ink-3)]" />
        </Link>
      )}

      {stages.length > 1 && (
        <div className="mt-2 flex justify-end">
          <Button variant="ghost" size="40" icon={open ? IconChevronUp : IconChevronDown} iconPosition="end" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
            {t(open ? "hideAll" : "showAll")}
          </Button>
        </div>
      )}

      <div id={listId} className="reveal" data-open={open} inert={!open}>
        <ol className="divide-y divide-[var(--line)]">
          {stages.map((s, i) => {
            const isDone = s.status === "completed";
            const isActive = s.status === "active";
            return (
              <li key={s.id}>
                <Link href={href(s.id)} className="flex min-h-14 items-center gap-3 py-2">
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-full",
                      isDone ? "bg-[var(--success-soft)] text-[var(--success)]" : isActive ? "bg-[var(--surface-2)] text-[var(--accent-text)]" : "text-[var(--ink-3)]",
                    )}
                  >
                    {isDone ? <IconCheck className="size-5" stroke={2.25} /> : isActive ? <IconPlayerPlayFilled className="size-4" /> : <IconLock className="size-[18px]" stroke={1.75} />}
                  </span>
                  <Line className={cn("flex-1", isActive ? "font-medium text-[var(--ink)]" : "text-[var(--ink-2)]")}>{`${i + 1}. ${s.name}`}</Line>
                  <span className="t-small shrink-0 text-[var(--ink-3)]">{t(isDone ? "done" : isActive ? "active" : "locked")}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}
