"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPencil } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { Textarea } from "@/components/ui-biib/Textarea";
import { setStageRequirements } from "@/server/actions/stages";

/** Studiya bu bosqiçda nima topşirişi kerakligi. Xodim yozadi, studiya faqat öqiydi. */
export function StageRequirements({ stageId, initial, canEdit }: { stageId: string; initial: string | null; canEdit: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const [draft, setDraft] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const editing = draft !== null;

  function save() {
    start(async () => {
      try {
        const r = await setStageRequirements(stageId, draft ?? "");
        if (!r.ok) { toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        toast.success(t("common.saved"));
        setDraft(null);
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h3 id={`req-${stageId}`} className="font-semibold text-[var(--ink)]">{t("review.requirements")}</h3>
        {canEdit && !editing && <Button variant="glass" size="40" icon={IconPencil} onClick={() => setDraft(initial ?? "")}>{t("common.edit")}</Button>}
      </div>
      {editing ? (
        <div className="mt-2 flex flex-col gap-3">
          <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={4} autoFocus aria-labelledby={`req-${stageId}`} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDraft(null)} disabled={pending}>{t("common.cancel")}</Button>
            <Button onClick={save} loading={pending}>{t("common.save")}</Button>
          </div>
        </div>
      ) : (
        <p className="whitespace-pre-wrap text-[var(--ink-2)] [overflow-wrap:anywhere]">{initial || t("review.noRequirements")}</p>
      )}
    </div>
  );
}
