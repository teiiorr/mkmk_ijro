"use client";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconMessageCircle } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { shareTaskToChat } from "@/server/actions/tasks";

/** Vazifani loyiha suhbatiga yuborish: muhokama şu yerda davom etadi. */
export function ShareTaskChatButton({ taskId }: { taskId: string }) {
  const t = useTranslations();
  const [pending, start] = useTransition();

  function share() {
    start(async () => {
      try {
        const res = await shareTaskToChat(taskId);
        if (!res.ok) {
          toast.error(t(`common.actionErrors.${res.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(t("contractor.tasks.sharedToChat"));
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <Button variant="glass" icon={IconMessageCircle} loading={pending} onClick={share} className="btn-compact" aria-label={t("contractor.tasks.discussInChat")}>
      <span className="btn-text">{t("contractor.tasks.discussInChat")}</span>
    </Button>
  );
}
