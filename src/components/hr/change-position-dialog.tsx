"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { Textarea } from "@/components/ui-biib/Textarea";
import { localizeName } from "@/lib/names";
import { STAFF_POSITIONS } from "@/lib/permissions/positions";
import { changePosition } from "@/server/actions/employees";

export type PositionInfo = {
  currentPosition: string;
  currentPositionTitle?: string | null;
  currentDepartmentId: string | null;
  departments: { id: string; name: string }[];
  managers: { id: string; fullName: string }[];
};

export function ChangePositionDialog({
  open,
  onOpenChange,
  userId,
  currentPosition,
  currentPositionTitle,
  currentDepartmentId,
  departments,
  managers,
}: PositionInfo & { open: boolean; onOpenChange: (open: boolean) => void; userId: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const text = (key: string) => String(fd.get(key) ?? "").trim() || null;
    start(async () => {
      try {
        const r = await changePosition({
          userId,
          newPosition: text("position") ?? currentPosition,
          positionTitle: text("positionTitle"),
          newDepartmentId: text("departmentId"),
          reportsToUserId: text("reportsTo"),
          reason: text("reason") ?? undefined,
        });
        if (!r.ok) { toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        toast.success(t("common.saved"));
        onOpenChange(false);
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("employees.changePosition.title")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-w-0 flex-col gap-5">
          <Field id="pos-new" label={t("employees.changePosition.newPosition")} required>
            {(c) => (
              <NativeSelect {...c} name="position" defaultValue={currentPosition}>
                {STAFF_POSITIONS.map((p) => <option key={p} value={p}>{t(`positions.${p}`)}</option>)}
              </NativeSelect>
            )}
          </Field>
          <Field id="pos-title" label={t("employees.changePosition.positionTitle")}>
            {(c) => <Input {...c} name="positionTitle" maxLength={200} defaultValue={currentPositionTitle ?? ""} placeholder={t("employees.changePosition.positionTitlePlaceholder")} />}
          </Field>
          <Field id="pos-department" label={t("employees.changePosition.department")}>
            {(c) => (
              <NativeSelect {...c} name="departmentId" defaultValue={currentDepartmentId ?? ""}>
                <option value="">{t("common.selectPlaceholder")}</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </NativeSelect>
            )}
          </Field>
          <Field id="pos-manager" label={t("employees.changePosition.reportsTo")}>
            {(c) => (
              <NativeSelect {...c} name="reportsTo" defaultValue="">
                <option value="">{t("common.selectPlaceholder")}</option>
                {managers.map((m) => <option key={m.id} value={m.id}>{localizeName(m.fullName, locale)}</option>)}
              </NativeSelect>
            )}
          </Field>
          <Field id="pos-reason" label={t("employees.changePosition.reason")}>
            {(c) => <Textarea {...c} name="reason" rows={2} maxLength={500} />}
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>{t("common.cancel")}</Button>
            <Button type="submit" loading={pending}>{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
