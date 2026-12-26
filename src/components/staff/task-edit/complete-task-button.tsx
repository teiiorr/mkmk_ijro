"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconCircleCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { completeTask } from "@/server/actions/task-edits";
import { errorMessageKey } from "./task-edit-logic";

/**
 * Bir neçta ijroçidan kamida bittasi bajarganda topşiriqni qolganlarini kutmasdan yopadi.
 * Yaşil rang "qabul qiliş" maʼnosida (BIIB qoidasi).
 */
export function CompleteTaskButton({ taskId, done, total }: { taskId: string; done: number; total: number }) {
  const t = useTranslations("staffX.taskEdit");
  const router = useRouter();
  const confirm = useConfirm();
  const [busy, start] = useTransition();

  async function onClick() {
    const yes = await confirm({
      title: t("completeTitle"),
      description: t("completeConfirm", { done, total }),
      confirmLabel: t("complete"),
    });
    if (!yes) return;
    start(async () => {
      try {
        const res = await completeTask(taskId);
        // Kimdir bizdan oldin yopib ulgurgan: kerakli holat allaqaçon bor, sahifani yangilaş kifoya.
        if (!res.ok && res.error === "task_completed") {
          router.refresh();
          return;
        }
        if (!res.ok) {
          toast.error(t(errorMessageKey(res.error), { name: res.detail ?? "" }));
          return;
        }
        toast.success(t("completedToast"));
        router.refresh();
      } catch (err) {
        toast.error(t("errors.generic"), { description: (err as Error).message });
      }
    });
  }

  return (
    <Button type="button" size="sm" variant="success" onClick={onClick} disabled={busy}>
      <IconCircleCheck className="size-4 shrink-0" />
      {t("complete")}
    </Button>
  );
}
