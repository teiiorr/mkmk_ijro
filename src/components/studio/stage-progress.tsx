"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconSend } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { Line } from "@/components/ui-biib/Line";
import { Textarea } from "@/components/ui-biib/Textarea";
import { timeAgo } from "@/lib/dates";
import { reportStageProgress } from "@/server/actions/studio";

export type StageProgressData = { progress: number; note: string | null; at: Date | string; byName?: string | null } | null;

/** Studiya aytgan bajariliş foizi: xodim va studiya sahifalarida bir xil. */
export function StageProgressBadge({ data }: { data: StageProgressData }) {
  const t = useTranslations();
  const locale = useLocale();
  if (!data) return <p className="text-[var(--ink-3)]">{t("studio.progress.none")}</p>;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <Line className="text-[var(--ink-3)]">{[data.byName ?? t("studio.progress.reported"), timeAgo(data.at, locale)].join(", ")}</Line>
        <span className="t-h3 tabular-nums text-[var(--ink)]">{data.progress}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-2)]" aria-hidden>
        {data.progress > 0 && <div className="bar-fill h-full rounded-full bg-[var(--chart-active)]" style={{ width: `max(${data.progress}%, 0.625rem)` }} />}
      </div>
      {data.note && <p className="whitespace-pre-wrap text-[var(--ink)] [overflow-wrap:anywhere]">{data.note}</p>}
    </div>
  );
}

/** Studiya faol bosqich bo'yicha bajarilish foizini yuboradi (kurator real vaqtda ko'radi). */
export function StageProgressReporter({ stageId, latest }: { stageId: string; latest: StageProgressData }) {
  const t = useTranslations();
  const router = useRouter();
  const [value, setValue] = useState<number>(latest?.progress ?? 0);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  function submit() {
    start(async () => {
      try {
        const r = await reportStageProgress({ stageId, progress: value, note: note.trim() || undefined });
        if (!r.ok) { toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        toast.success(t("studio.progress.saved"));
        setNote("");
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Field id="stage-progress" label={t("studio.progress.hint")}>
        {(control) => (
          <span className="flex items-center gap-4">
            <input {...control} type="range" min={0} max={100} step={5} value={value} onChange={(e) => setValue(Number(e.target.value))} className="h-12 min-w-0 flex-1 cursor-pointer accent-[var(--tint)]" />
            <output className="t-h2 w-[4.5ch] text-right tabular-nums text-[var(--ink)]">{value}%</output>
          </span>
        )}
      </Field>
      <Field id="stage-progress-note" label={t("studio.progress.notePlaceholder")}>
        {(control) => <Textarea {...control} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} />}
      </Field>
      <div className="flex justify-end">
        <Button type="submit" variant="glass" icon={IconSend} loading={pending}>{t("studio.progress.submit")}</Button>
      </div>
      {latest && (
        <div className="border-t border-[var(--line)] pt-5">
          <StageProgressBadge data={latest} />
        </div>
      )}
    </form>
  );
}
