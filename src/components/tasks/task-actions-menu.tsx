"use client";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { IconDotsVertical, IconMessageCircle, IconPrinter, IconTrash } from "@tabler/icons-react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui-biib/Button";
import { MENU_ITEM } from "@/components/ui-biib/menu";
import { useRouter } from "@/i18n/navigation";
import { deleteTask, shareTaskToChat } from "@/server/actions/tasks";

/** Topşiriqning kam işlatiladigan amallari: çop etiş, suhbatga yuboriş va (faqat egasiga) öçiriş. */
export function TaskActionsMenu({ taskId, title, canShare, canDelete, backHref }: { taskId: string; title: string; canShare: boolean; canDelete: boolean; backHref: string }) {
  const t = useTranslations();
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();

  const run = (action: () => Promise<{ ok: true } | { ok: false; error: string }>, message: string, done?: () => void) =>
    start(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          toast.error(t(`common.actionErrors.${result.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(message);
        done?.();
      } catch {
        toast.error(t("common.error"));
      }
    });

  async function remove() {
    const yes = await confirm({ title: t("tasks.deleteTask.confirmTitle", { title }), description: t("tasks.deleteTask.confirmDetails"), confirmLabel: t("tasks.deleteTask.confirm"), tone: "danger" });
    if (yes) run(() => deleteTask(taskId), t("tasks.deleteTask.done"), () => router.replace(backHref));
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button iconOnly variant="glass" icon={IconDotsVertical} aria-label={t("common.actions")} loading={pending} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} className="menu-panel">
          <DropdownMenu.Item asChild className={MENU_ITEM}>
            <a href={`/api/export/task/${taskId}`}>
              <IconPrinter className="size-5 text-[var(--ink-3)]" />
              {t("tasks.print")}
            </a>
          </DropdownMenu.Item>
          {canShare && (
            <DropdownMenu.Item className={MENU_ITEM} onSelect={() => run(() => shareTaskToChat(taskId), t("contractor.tasks.sharedToChat"))}>
              <IconMessageCircle className="size-5 text-[var(--ink-3)]" />
              {t("contractor.tasks.discussInChat")}
            </DropdownMenu.Item>
          )}
          {canDelete && (
            <DropdownMenu.Item className={`${MENU_ITEM} text-[var(--danger)]`} onSelect={() => void remove()}>
              <IconTrash className="size-5" />
              {t("tasks.deleteTask.label")}
            </DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
