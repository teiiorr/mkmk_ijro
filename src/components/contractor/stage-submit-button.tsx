"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconSend } from "@tabler/icons-react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui-biib/Button";
import { submitStageWork } from "@/server/actions/stages";

/** Studiya bosqiç işini topşiradi. Topşirilgandan keyin tugma yöqoladi, holat sarlavhada körinadi. */
export function StageSubmitButton({ stageId, reviewStatus }: { stageId: string; reviewStatus: string }) {
  const t = useTranslations();
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  if (reviewStatus === "submitted") return null;
  const label = t(reviewStatus === "changes_requested" ? "review.resubmit" : "review.submit");

  async function submit() {
    if (!(await confirm({ title: t("review.submitConfirm"), confirmLabel: label }))) return;
    start(async () => {
      try {
        const r = await submitStageWork(stageId);
        if (!r.ok) {
          toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(t("review.submitSuccess"));
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <Button icon={IconSend} loading={pending} onClick={() => void submit()}>
      {label}
    </Button>
  );
}
