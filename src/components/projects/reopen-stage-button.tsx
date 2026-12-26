"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconArrowBackUp } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { reopenStage } from "@/server/actions/stages";

/** Adaşib yakunlangan oxirgi bosqiçni yana faol qiladi, keyingisini qayta qulflaydi. Avval söraydi. */
export function ReopenStageButton({ stageId }: { stageId: string }) {
  const t = useTranslations();
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();

  async function reopen() {
    if (!(await confirm({ title: t("projects.stageActions.reopenConfirm"), confirmLabel: t("projects.stageActions.reopenYes") }))) return;
    start(async () => {
      try {
        const r = await reopenStage(stageId);
        if (!r.ok) {
          toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(t("projects.stageActions.reopened"));
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <Button variant="glass" icon={IconArrowBackUp} className="btn-compact" loading={pending} onClick={() => void reopen()}>
      <span className="btn-text">{t("projects.stageActions.reopen")}</span>
    </Button>
  );
}
