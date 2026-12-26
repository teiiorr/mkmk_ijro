"use client";
import { useTranslations } from "next-intl";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useState, useTransition } from "react";
import { Card } from "@/components/ui-biib/Card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { shortName } from "@/lib/names";
import { IconPencil as Pencil, IconTrash as Trash2, IconPlus as Plus, IconX as X } from "@tabler/icons-react";
import { createDepartment, updateDepartment, deleteDepartment } from "@/server/actions/departments";
import { PageHeader } from "@/components/ui-biib/PageHeader";

type Dept = {
  id: string;
  name: string;
  parentDepartmentId: string | null;
  headUserId: string | null;
  headFullName: string | null;
  memberCount: number;
  nameUzLatn?: string | null;
  nameUzCyrl?: string | null;
  nameRu?: string | null;
  nameEn?: string | null;
  description?: string | null;
};
type Manager = { id: string; fullName: string };

export function DepartmentsManager({ departments, managers }: { departments: Dept[]; managers: Manager[] }) {
  const t = useTranslations();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<string | "new" | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>, id: string | "new") {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: String(fd.get("name") ?? ""),
      nameRu: (fd.get("nameRu") as string) || null,
      nameEn: (fd.get("nameEn") as string) || null,
      nameUzLatn: (fd.get("nameUzLatn") as string) || null,
      nameUzCyrl: (fd.get("nameUzCyrl") as string) || null,
      description: (fd.get("description") as string) || null,
      parentDepartmentId: (fd.get("parentDepartmentId") as string) || null,
      headUserId: (fd.get("headUserId") as string) || null,
    };
    start(async () => {
      if (id === "new") await createDepartment(payload);
      else await updateDepartment(id, payload);
      setEditing(null);
    });
  }

  async function onDelete(id: string) {
    if (!(await confirm({ description: t("common.confirmDelete"), tone: "danger" }))) return;
    start(async () => { await deleteDepartment(id); });
  }

  // Oddiy funksiya, komponent emas: har renderda yangi komponent turi yaratilsa, React
  // formani qayta montaj qilib, kiritilayotgan matnni öçirib yuborardi.
  // key: boşqa bölimni tahrirlaşga ötganda forma qayta montaj qilinsin, aks holda maydonlar
  // oldingi bölim qiymatlarini saqlab, ularni yangi bölimga yozib yuborardi.
  const renderForm = (id: string | "new", initial?: Partial<Dept>) => (
    <Card solid key={id}>
      <form onSubmit={(e) => onSubmit(e, id)} className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1.5 md:col-span-2">
          <Label>{t("departments.fields.name")}</Label>
          <Input name="name" required defaultValue={initial?.name ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label>{t("departments.fields.head")}</Label>
          <Select name="headUserId" defaultValue={initial?.headUserId ?? undefined}>
            <SelectTrigger><SelectValue placeholder={t("common.selectPlaceholder")} /></SelectTrigger>
            <SelectContent>
              {managers.map((m) => <SelectItem key={m.id} value={m.id}>{shortName(m.fullName)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>{t("departments.fields.parent")}</Label>
          <Select name="parentDepartmentId" defaultValue={initial?.parentDepartmentId ?? undefined}>
            <SelectTrigger><SelectValue placeholder={t("common.selectPlaceholder")} /></SelectTrigger>
            <SelectContent>
              {departments
                .filter((d) => d.id !== initial?.id)
                .map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>{t("departments.fields.nameRu")}</Label>
          <Input name="nameRu" defaultValue={initial?.nameRu ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label>{t("departments.fields.nameEn")}</Label>
          <Input name="nameEn" defaultValue={initial?.nameEn ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label>{t("departments.fields.nameUzLatn")}</Label>
          <Input name="nameUzLatn" defaultValue={initial?.nameUzLatn ?? ""} />
        </div>
        <div className="space-y-1.5">
          <Label>{t("departments.fields.nameUzCyrl")}</Label>
          <Input name="nameUzCyrl" defaultValue={initial?.nameUzCyrl ?? ""} />
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <Label>{t("departments.fields.description")}</Label>
          <Textarea name="description" rows={2} defaultValue={initial?.description ?? ""} />
        </div>
        <div className="flex justify-end gap-2 md:col-span-2">
          <Button type="button" variant="ghost" onClick={() => setEditing(null)}><X className="size-4" /> {t("common.cancel")}</Button>
          <Button type="submit" disabled={pending}>{t("common.save")}</Button>
        </div>
      </form>
    </Card>
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Qöşiş tugmasi sarlavha qatorida: tahrir holati şu komponentda, şuning uçun sarlavha ham şu yerda. */}
      <PageHeader
        title={t("departments.pageTitle")}
        actions={
          editing !== "new" ? (
            <Button onClick={() => setEditing("new")}><Plus className="size-4" /> {t("departments.addBtn")}</Button>
          ) : undefined
        }
      />
      {editing === "new" && renderForm("new")}

      <Card solid bare className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow><TableHead>{t("departments.table.name")}</TableHead><TableHead>{t("departments.table.head")}</TableHead><TableHead>{t("departments.table.members")}</TableHead><TableHead></TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {departments.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="font-medium text-[var(--ink)]">{d.name}</TableCell>
                <TableCell className="text-[var(--ink-2)]">{d.headFullName ?? "—"}</TableCell>
                <TableCell className="tabular-nums text-[var(--ink-2)]">{d.memberCount}</TableCell>
                <TableCell className="space-x-1 text-right">
                  <Button variant="ghost" size="icon" aria-label={t("common.edit")} onClick={() => setEditing(d.id)}><Pencil className="size-4" /></Button>
                  <Button variant="ghost" size="icon" aria-label={t("common.delete")} onClick={() => onDelete(d.id)}><Trash2 className="size-4" /></Button>
                </TableCell>
              </TableRow>
            ))}
            {departments.length === 0 && (
              <TableRow><TableCell colSpan={4} className="py-6 text-center text-[var(--ink-3)]">{t("departments.empty")}</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {editing && editing !== "new" && (
        renderForm(editing, departments.find((d) => d.id === editing) ?? undefined)
      )}
    </div>
  );
}
