"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconTrash } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { deleteTask } from "@/server/actions/tasks";

/** Faqat tizim egasiga: topşiriqni hamma uçun butunlay öçiradi (tasdiqlaş bilan). */
export function DeleteTaskButton({ taskId, title }: { taskId: string; title: string }) {
  const t = useTranslations("tasks.deleteTask");
  const tc = useTranslations();
  const confirm = useConfirm();
  const router = useRouter();
  const [pending, start] = useTransition();

  async function onClick() {
    const ok = await confirm({
      title: t("confirmTitle", { title }),
      description: t("confirmDetails"),
      confirmLabel: t("confirm"),
      tone: "danger",
    });
    if (!ok) return;
    start(async () => {
      try {
        const r = await deleteTask(taskId);
        if (!r.ok) {
          toast.error(tc(`common.actionErrors.${r.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(t("done"));
        // Egasi odatda "Butun markaz"dan keladi: öşa yerga qaytadi.
        router.replace("/tasks/control?scope=all");
      } catch {
        toast.error(tc("common.error"));
      }
    });
  }

  return (
    <Button type="button" variant="outline" size="sm" className="shrink-0 text-[var(--danger)]" disabled={pending} onClick={onClick} aria-label={t("label")} title={t("label")}>
      <IconTrash className="size-4" /> {t("button")}
    </Button>
  );
}
