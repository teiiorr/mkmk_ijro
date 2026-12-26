"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { createStudioWithLogin, deleteContractor, renameContractor } from "@/server/actions/projects";

type Result = { ok: true } | { ok: false; error: string };

/** Amalni bajaradi, natijasini xabar bilan aytadi. Muvaffaqiyatli bölsa `after`. */
function useAction() {
  const tr = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<Result>, success: string, after?: () => void) =>
    start(async () => {
      try {
        const r = await action();
        if (!r.ok) {
          toast.error(tr(`common.actionErrors.${r.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(success);
        after?.();
        router.refresh();
      } catch {
        toast.error(tr("common.error"));
      }
    });
  return { pending, run };
}

const EMPTY = { name: "", contactPerson: "", contactEmail: "", password: "", contactPhone: "" };

export function CreateStudioButton() {
  const t = useTranslations("contractors");
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const change = (next: boolean) => {
    setOpen(next);
    if (!next) setForm(EMPTY);
  };
  const valid = form.name.trim().length >= 2 && form.contactPerson.trim().length >= 2 && form.contactEmail.includes("@") && form.password.length >= 6;

  return (
    <>
      <Button icon={IconPlus} onClick={() => setOpen(true)}>
        {t("addShort")}
      </Button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("createStudio")}</DialogTitle>
          </DialogHeader>
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) run(() => createStudioWithLogin(form), t("studioCreated"), () => change(false));
            }}
          >
            <Field id="st-name" label={t("fields.name")} required>
              {(control) => <Input {...control} value={form.name} onChange={set("name")} autoFocus />}
            </Field>
            <Field id="st-person" label={t("fields.contactPerson")} required>
              {(control) => <Input {...control} value={form.contactPerson} onChange={set("contactPerson")} />}
            </Field>
            <Field id="st-phone" label={t("fields.phone")}>
              {(control) => <Input {...control} type="tel" inputMode="tel" value={form.contactPhone} onChange={set("contactPhone")} placeholder="+998" />}
            </Field>
            <Field id="st-email" label={t("fields.email")} required>
              {(control) => <Input {...control} type="email" autoComplete="off" value={form.contactEmail} onChange={set("contactEmail")} />}
            </Field>
            <Field id="st-password" label={t("fields.password")} hint={t("fields.passwordHint")} required>
              {(control) => <Input {...control} autoComplete="off" value={form.password} onChange={set("password")} />}
            </Field>
            <DialogFooter>
              <Button variant="ghost" onClick={() => change(false)} disabled={pending}>{t("cancel")}</Button>
              <Button type="submit" loading={pending} disabled={!valid}>{t("create")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function RenameStudioButton({ companyId, currentName }: { companyId: string; currentName: string }) {
  const t = useTranslations("contractors");
  const { pending, run } = useAction();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(currentName);

  return (
    <>
      <Button
        variant="glass"
        icon={IconPencil}
        iconOnly
        aria-label={t("editName")}
        onClick={() => {
          setName(currentName);
          setOpen(true);
        }}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("editName")}</DialogTitle>
          </DialogHeader>
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => renameContractor(companyId, name), t("studioRenamed"), () => setOpen(false));
            }}
          >
            <Field id="st-rename" label={t("fields.name")}>
              {(control) => <Input {...control} value={name} onChange={(e) => setName(e.target.value)} autoFocus />}
            </Field>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>{t("cancel")}</Button>
              <Button type="submit" loading={pending} disabled={name.trim().length < 2}>{t("save")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Loyihasi bor studiya öçirilmaydi: tugma ham çiqmaydi. */
export function DeleteStudioButton({ companyId, studioName, hasProjects }: { companyId: string; studioName: string; hasProjects: boolean }) {
  const t = useTranslations("contractors");
  const router = useRouter();
  const confirm = useConfirm();
  const { pending, run } = useAction();
  if (hasProjects) return null;

  async function remove() {
    const ok = await confirm({ title: t("deleteStudio"), description: t("deleteConfirm", { name: studioName }), confirmLabel: t("delete"), tone: "danger" });
    if (ok) run(() => deleteContractor(companyId), t("studioDeleted"), () => router.replace("/contractors"));
  }

  return <Button variant="glass" icon={IconTrash} iconOnly aria-label={t("deleteStudio")} loading={pending} onClick={() => void remove()} />;
}
