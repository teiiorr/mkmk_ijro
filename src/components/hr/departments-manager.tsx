"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { IconBuilding, IconDotsVertical, IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Disclosure } from "@/components/ui-biib/Disclosure";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { MENU_ITEM } from "@/components/ui-biib/menu";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { IconTile, RowText } from "@/components/ui-biib/Rows";
import { Textarea } from "@/components/ui-biib/Textarea";
import { localizeName } from "@/lib/names";
import { createDepartment, deleteDepartment, updateDepartment } from "@/server/actions/departments";
import type { DepartmentRow } from "@/server/queries/departments";

const TRANSLATIONS = ["nameUzLatn", "nameUzCyrl", "nameRu", "nameEn"] as const;

/** Bölimlar röyxati. Qator bosilsa tahrirlaş oynasi oçiladi. */
export function DepartmentsManager({ departments, managers }: { departments: DepartmentRow[]; managers: { id: string; fullName: string }[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<DepartmentRow | "new" | null>(null);
  const current = editing === "new" ? null : editing;
  const person = (name: string) => localizeName(name, locale);

  const run = (action: () => Promise<unknown>) =>
    start(async () => {
      try {
        await action();
        toast.success(t("common.saved"));
        setEditing(null);
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const text = (key: string) => String(fd.get(key) ?? "").trim() || null;
    const values = {
      name: text("name") ?? "",
      nameUzLatn: text("nameUzLatn"),
      nameUzCyrl: text("nameUzCyrl"),
      nameRu: text("nameRu"),
      nameEn: text("nameEn"),
      description: text("description"),
      parentDepartmentId: text("parentDepartmentId"),
      headUserId: text("headUserId"),
    };
    run(() => (current ? updateDepartment(current.id, values) : createDepartment(values)));
  }

  async function remove(d: DepartmentRow) {
    if (await confirm({ title: t("departments.deleteConfirm", { name: d.name }), confirmLabel: t("common.delete"), tone: "danger" })) run(() => deleteDepartment(d.id));
  }

  return (
    <div>
      <PageHeader
        title={t("departments.pageTitle")}
        actions={<Button icon={IconPlus} className="btn-compact" onClick={() => setEditing("new")}><span className="btn-text">{t("departments.addBtn")}</span></Button>}
      />

      <Card>
        {departments.length === 0 ? (
          <EmptyState compact icon={IconBuilding} title={t("departments.empty")} />
        ) : (
          <ul className="-my-2 divide-y divide-[var(--line)]">
            {departments.map((d) => (
              <li key={d.id} className="flex items-center gap-1">
                <button type="button" onClick={() => setEditing(d)} className="pressable flex min-h-[4.25rem] min-w-0 flex-1 items-center gap-3 py-2.5 text-left">
                  <IconTile icon={IconBuilding} />
                  <RowText title={d.name} sub={[t("staffX.staffDirectory.members", { count: d.memberCount }), d.headFullName && `${t("departments.table.head")}: ${person(d.headFullName)}`].filter(Boolean).join(", ")} />
                </button>
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <Button iconOnly variant="ghost" icon={IconDotsVertical} className="-mr-3" disabled={pending} aria-label={`${t("common.actions")}: ${d.name}`} />
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content align="end" sideOffset={4} className="menu-panel">
                      <DropdownMenu.Item className={MENU_ITEM} onSelect={() => setEditing(d)}>
                        <IconPencil className="size-5 text-[var(--ink-3)]" />
                        {t("common.edit")}
                      </DropdownMenu.Item>
                      <DropdownMenu.Item className={`${MENU_ITEM} text-[var(--danger)]`} onSelect={() => void remove(d)}>
                        <IconTrash className="size-5" />
                        {t("common.delete")}
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{t(current ? "departments.editTitle" : "departments.addBtn")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="flex min-w-0 flex-col gap-5">
            <Field id="dept-name" label={t("departments.fields.name")} required>
              {(c) => <Input {...c} name="name" minLength={2} maxLength={255} defaultValue={current?.name ?? ""} autoComplete="off" />}
            </Field>
            <Field id="dept-head" label={t("departments.fields.head")}>
              {(c) => (
                <NativeSelect {...c} name="headUserId" defaultValue={current?.headUserId ?? ""}>
                  <option value="">{t("common.selectPlaceholder")}</option>
                  {managers.map((m) => <option key={m.id} value={m.id}>{person(m.fullName)}</option>)}
                </NativeSelect>
              )}
            </Field>
            <Field id="dept-parent" label={t("departments.fields.parent")}>
              {(c) => (
                <NativeSelect {...c} name="parentDepartmentId" defaultValue={current?.parentDepartmentId ?? ""}>
                  <option value="">{t("common.selectPlaceholder")}</option>
                  {departments.filter((d) => d.id !== current?.id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </NativeSelect>
              )}
            </Field>
            <Disclosure title={t("common.moreInfo")}>
              <div className="flex flex-col gap-5">
                {TRANSLATIONS.map((key) => (
                  <Field key={key} id={`dept-${key}`} label={t(`departments.fields.${key}`)}>
                    {(c) => <Input {...c} name={key} maxLength={255} defaultValue={current?.[key] ?? ""} autoComplete="off" />}
                  </Field>
                ))}
                <Field id="dept-description" label={t("departments.fields.description")}>
                  {(c) => <Textarea {...c} name="description" rows={3} defaultValue={current?.description ?? ""} />}
                </Field>
              </div>
            </Disclosure>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setEditing(null)} disabled={pending}>{t("common.cancel")}</Button>
              <Button type="submit" loading={pending}>{t("common.save")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
