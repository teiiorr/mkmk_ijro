"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { IconDotsVertical, IconPlayerPause, IconPlayerPlay, IconRotate, IconTrash } from "@tabler/icons-react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui-biib/Button";
import { MENU_ITEM } from "@/components/ui-biib/menu";
import { deleteProject, setProjectInProgress, setProjectOnHold } from "@/server/actions/projects";

/** Loyihaning kam işlatiladigan amallari. Tahrirlaş alohida tugmada. */
export function ProjectActionsMenu({
  projectId,
  onHold,
  inProgress,
  showInProgress,
  canDelete,
}: {
  projectId: string;
  onHold: boolean;
  inProgress: boolean;
  showInProgress: boolean;
  canDelete: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();

  const run = (action: () => Promise<unknown>) =>
    start(async () => {
      try {
        await action();
        toast.success(t("projects.saved"));
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });

  async function remove() {
    const yes = await confirm({ title: t("projects.delete.confirm"), confirmLabel: t("projects.delete.yes"), tone: "danger" });
    if (!yes) return;
    start(async () => {
      try {
        await deleteProject(projectId);
        router.push("/projects");
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button iconOnly variant="glass" size="48" icon={IconDotsVertical} aria-label={t("common.actions")} loading={pending} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={8} className="menu-panel">
          <DropdownMenu.Item className={MENU_ITEM} onSelect={() => run(() => setProjectOnHold(projectId, !onHold))}>
            {onHold ? <IconPlayerPlay className="size-5 text-[var(--ink-3)]" /> : <IconPlayerPause className="size-5 text-[var(--ink-3)]" />}
            {t(onHold ? "projects.resume" : "projects.pause")}
          </DropdownMenu.Item>
          {showInProgress && (
            <DropdownMenu.Item className={MENU_ITEM} onSelect={() => run(() => setProjectInProgress(projectId, !inProgress))}>
              {inProgress ? <IconRotate className="size-5 text-[var(--ink-3)]" /> : <IconPlayerPlay className="size-5 text-[var(--ink-3)]" />}
              {t(inProgress ? "projects.clearInProgress" : "projects.markInProgress")}
            </DropdownMenu.Item>
          )}
          {canDelete && (
            <DropdownMenu.Item className={`${MENU_ITEM} text-[var(--danger)]`} onSelect={() => void remove()}>
              <IconTrash className="size-5" />
              {t("projects.delete.button")}
            </DropdownMenu.Item>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
