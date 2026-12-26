"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconArrowBackUp, IconCheck, IconClock } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { FileRow } from "@/components/files/file-list";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Field } from "@/components/ui-biib/Field";
import { Section } from "@/components/ui-biib/Section";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { Textarea } from "@/components/ui-biib/Textarea";
import { formatDateTime } from "@/lib/dates";
import { reviewAssigneeResponse } from "@/server/actions/tasks";

export type StudioAnswer = {
  userId: string;
  status: string;
  responseText: string | null;
  responseFileUrl: string | null;
  responseFileName: string | null;
  responseSubmittedAt: Date | string | null;
  viewedAt: Date | string | null;
};

/**
 * Studiyaning javobi xodim tomonida: matn, fayl va vaqti. Tekşiruvdagi javobni boşqaruvçi
 * qabul qiladi yoki nimani tuzatiş kerakligini yozib qaytaradi.
 */
export function StudioAnswerCard({ taskId, answer, canReview }: { taskId: string; answer: StudioAnswer; canReview: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [returning, setReturning] = useState(false);
  const [note, setNote] = useState("");

  const answered = !!answer.responseSubmittedAt;
  const reviewing = answered && answer.status === "under_review";
  // Qaytarilgan javob saqlanadi, holat esa darhol "bajarilmoqda" böladi: studiya yangisini yozadi.
  const returned = answered && !reviewing && answer.status !== "completed";
  const status: { tone: StatusTone; label: string } | null =
    answer.status === "completed"
      ? { tone: "success", label: t("tasks.response.approved") }
      : reviewing
        ? { tone: "warning", label: t("tasks.response.underReview") }
        : returned
          ? { tone: "danger", label: t("tasks.review.returned") }
          : null;

  function decide(decision: "completed" | "rejected") {
    start(async () => {
      try {
        const r = await reviewAssigneeResponse(taskId, answer.userId, decision, note);
        if (!r.ok) {
          toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(t(decision === "completed" ? "tasks.review.approvedToast" : "tasks.review.rejectedToast"));
        setReturning(false);
        setNote("");
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <Section title={t("tasks.review.title")} action={status && <Status tone={status.tone}>{status.label}</Status>}>
      <Card className="flex min-w-0 flex-col gap-4">
        {answered ? (
          <>
            <div>
              <p className="whitespace-pre-wrap text-[var(--ink)] [overflow-wrap:anywhere]">{answer.responseText}</p>
              <p className="t-small mt-1 tabular-nums text-[var(--ink-3)]">{formatDateTime(answer.responseSubmittedAt!, locale)}</p>
            </div>
            {answer.responseFileUrl && (
              <ul>
                <FileRow href={answer.responseFileUrl} name={answer.responseFileName ?? t("common.file")} />
              </ul>
            )}
          </>
        ) : (
          <EmptyState compact icon={IconClock} title={t(answer.viewedAt ? "tasks.review.waiting" : "tasks.review.notSeen")} />
        )}

        {canReview && reviewing && !returning && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="glass" disabled={pending} onClick={() => setReturning(true)}>{t("tasks.review.return")}</Button>
            <Button icon={IconCheck} loading={pending} onClick={() => decide("completed")}>{t("tasks.review.accept")}</Button>
          </div>
        )}

        {canReview && reviewing && returning && (
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (note.trim()) decide("rejected");
            }}
          >
            <Field id="answer-return-note" label={t("tasks.review.returnNote")} required>
              {(control) => <Textarea {...control} rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />}
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" disabled={pending} onClick={() => setReturning(false)}>{t("common.cancel")}</Button>
              <Button type="submit" icon={IconArrowBackUp} loading={pending} disabled={!note.trim()}>{t("tasks.review.return")}</Button>
            </div>
          </form>
        )}
      </Card>
    </Section>
  );
}
