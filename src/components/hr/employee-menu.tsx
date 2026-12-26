"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { IconArchive, IconArchiveOff, IconBriefcase, IconCamera, IconDotsVertical, IconFileTypePdf } from "@tabler/icons-react";
import { ChangePositionDialog, type PositionInfo } from "@/components/hr/change-position-dialog";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { MENU_ITEM } from "@/components/ui-biib/menu";
import { compressImage } from "@/lib/images/compress";
import { archiveEmployee, restoreEmployee } from "@/server/actions/employees";

/** Xodim ustidagi amallar: lavozim, surat, PDF kartoçka, arxiv. */
export function EmployeeMenu({ userId, archived, canManage, position }: { userId: string; archived: boolean; canManage: boolean; position?: PositionInfo }) {
  const t = useTranslations();
  const router = useRouter();
  const photo = useRef<HTMLInputElement>(null);
  const [archiving, setArchiving] = useState(false);
  const [changing, setChanging] = useState(false);
  const [pending, start] = useTransition();

  const run = (action: () => Promise<{ ok: true } | { ok: false; error: string } | void>) =>
    start(async () => {
      try {
        const r = await action();
        if (r && !r.ok) { toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        toast.success(t("common.saved"));
        setArchiving(false);
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });

  const upload = (raw: File) =>
    run(async () => {
      const { file } = await compressImage(raw, { targetBytes: 200 * 1024, maxDimension: 512 });
      const res = await fetch(`/api/files/avatar?userId=${userId}&name=${encodeURIComponent(file.name)}`, { method: "POST", body: file, headers: { "Content-Type": file.type } });
      if (!res.ok) throw new Error("upload failed");
    });

  function archive(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const date = String(new FormData(e.currentTarget).get("date"));
    run(() => archiveEmployee(userId, date));
  }

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button iconOnly variant="glass" icon={IconDotsVertical} aria-label={t("common.actions")} loading={pending} />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={8} className="menu-panel">
            {position && (
              <DropdownMenu.Item className={MENU_ITEM} onSelect={() => setChanging(true)}>
                <IconBriefcase className="size-5 text-[var(--ink-3)]" />
                {t("employees.changePosition.btn")}
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Item className={MENU_ITEM} onSelect={() => photo.current?.click()}>
              <IconCamera className="size-5 text-[var(--ink-3)]" />
              {t("employees.changePhoto")}
            </DropdownMenu.Item>
            {canManage && (
              <>
                <DropdownMenu.Item asChild className={MENU_ITEM}>
                  <a href={`/api/export/employee-card/${userId}`}>
                    <IconFileTypePdf className="size-5 text-[var(--ink-3)]" />
                    {t("employees.profile.printPdf")}
                  </a>
                </DropdownMenu.Item>
                {archived ? (
                  <DropdownMenu.Item className={MENU_ITEM} onSelect={() => run(() => restoreEmployee(userId))}>
                    <IconArchiveOff className="size-5 text-[var(--ink-3)]" />
                    {t("employees.archive.btnRestore")}
                  </DropdownMenu.Item>
                ) : (
                  <DropdownMenu.Item className={`${MENU_ITEM} text-[var(--danger)]`} onSelect={() => setArchiving(true)}>
                    <IconArchive className="size-5" />
                    {t("employees.archive.btn")}
                  </DropdownMenu.Item>
                )}
              </>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <input
        ref={photo}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label={t("employees.changePhoto")}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload(file);
          e.target.value = "";
        }}
      />

      {position && <ChangePositionDialog {...position} userId={userId} open={changing} onOpenChange={setChanging} />}

      <Dialog open={archiving} onOpenChange={setArchiving}>
        <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{t("employees.archive.title")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={archive} className="flex flex-col gap-5">
            <Field id="archive-date" label={t("employees.archive.date")} required>
              {(c) => <Input {...c} name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />}
            </Field>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setArchiving(false)} disabled={pending}>{t("common.cancel")}</Button>
              <Button type="submit" loading={pending}>{t("employees.archive.btn")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
