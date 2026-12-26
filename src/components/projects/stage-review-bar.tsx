"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconArrowBackUp, IconCheck, IconEye } from "@tabler/icons-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { Textarea } from "@/components/ui-biib/Textarea";
import { acceptStage, completeStage, requestStageChanges } from "@/server/actions/stages";

/**
 * Faol bosqiçning keyingi qadami. Studiya işni topşirgan bölsa: qabul qiliş yoki tuzatişga qaytariş,
 * aks holda bitta "Bosqiçni yakunlaş".
 */
export function StageReviewBar({ stageId, reviewStatus }: { stageId: string; reviewStatus: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [returning, setReturning] = useState(false);
  const [note, setNote] = useState("");
  const submitted = reviewStatus === "submitted";

  function run<R extends { ok: true } | { ok: false; error: string }>(action: () => Promise<R>, done: (result: Extract<R, { ok: true }>) => string) {
    start(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          toast.error(t(`common.actionErrors.${(result as { error: string }).error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(done(result as Extract<R, { ok: true }>));
        setReturning(false);
        setNote("");
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {submitted && (
        <p className="flex items-center gap-2 text-[var(--ink)]">
          <IconEye aria-hidden className="size-5 shrink-0 text-[var(--accent-text)]" stroke={1.75} />
          {t("review.awaitingReview")}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {submitted && (
          <Button variant="glass" icon={IconArrowBackUp} disabled={pending} onClick={() => setReturning(true)}>
            {t("review.requestChanges")}
          </Button>
        )}
        <Button
          icon={IconCheck}
          loading={pending}
          onClick={() =>
            run(
              () => (submitted ? acceptStage(stageId) : completeStage(stageId)),
              (r) => t(r.projectCompleted ? "projects.stageActions.projectCompleted" : "projects.stageActions.completed"),
            )
          }
        >
          {t(submitted ? "review.accept" : "projects.stageActions.complete")}
        </Button>
      </div>

      <Dialog open={returning} onOpenChange={setReturning}>
        <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{t("review.requestChanges")}</DialogTitle>
          </DialogHeader>
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => requestStageChanges(stageId, note.trim()), () => t("review.changesSent"));
            }}
          >
            <Field id="return-note" label={t("review.notePlaceholder")} required>
              {(control) => <Textarea {...control} value={note} onChange={(e) => setNote(e.target.value)} rows={4} autoFocus />}
            </Field>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setReturning(false)} disabled={pending}>{t("common.cancel")}</Button>
              <Button type="submit" loading={pending} disabled={note.trim().length < 2}>{t("common.send")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
