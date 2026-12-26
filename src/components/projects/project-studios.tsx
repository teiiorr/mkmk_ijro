"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconBuildingStore, IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { Line } from "@/components/ui-biib/Line";
import { InfoRow } from "./info-row";
import type { ActionResult } from "@/lib/action-result";
import { addProjectStudio, createContractor, removeProjectStudio } from "@/server/actions/projects";

type Option = { id: string; name: string };

/** Loyihaning studiyasi (bir neçta bölişi mumkin). Muharrir oynada qöşadi yoki olib taşlaydi. */
export function ProjectStudios({ projectId, studios, options, canOpen, canEdit }: { projectId: string; studios: Option[]; options: Option[]; canOpen: boolean; canEdit: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pending, start] = useTransition();
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const isNew = name.trim() !== "" && !options.some((o) => same(o.name, name));

  function run(action: () => Promise<ActionResult>, message: string) {
    start(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          toast.error(t(`common.actionErrors.${result.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(message);
        setName("");
        setPhone("");
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  function add(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    run(async () => {
      const known = options.find((o) => same(o.name, name));
      const id = known?.id ?? (await createContractor({ name: name.trim(), contactPhone: phone.trim() || null })).id;
      return addProjectStudio(projectId, id);
    }, t("projects.contractor.saved"));
  }

  const rows: { id: string; name: string; href?: string }[] = studios.length
    ? studios.map((s) => ({ ...s, href: canOpen ? `/contractors/${s.id}` : undefined }))
    : [{ id: "none", name: t("projects.contractor.none") }];

  return (
    <>
      {rows.map((s, i) => (
        <InfoRow
          key={s.id}
          icon={IconBuildingStore}
          label={t("projects.contractorLabel")}
          value={s.name}
          href={s.href}
          aside={
            canEdit &&
            i === 0 && (
              <Button iconOnly variant="ghost" size="40" icon={studios.length ? IconPencil : IconPlus} aria-label={`${t(studios.length ? "common.edit" : "common.add")}: ${t("projects.contractorLabel")}`} onClick={() => setOpen(true)} />
            )
          }
        />
      ))}
      {canEdit && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>{t("projects.contractorLabel")}</DialogTitle>
            </DialogHeader>
            {studios.length > 0 && (
              <ul className="divide-y divide-[var(--line)] rounded-[var(--radius-control)] border border-[var(--line)] px-4">
                {studios.map((s) => (
                  <li key={s.id} className="flex min-h-14 items-center gap-3">
                    <Line className="flex-1 font-medium">{s.name}</Line>
                    <Button iconOnly variant="ghost" size="40" icon={IconTrash} disabled={pending} aria-label={`${t("projects.contractor.remove")}: ${s.name}`} onClick={() => run(() => removeProjectStudio(projectId, s.id), t("projects.contractor.removed"))} />
                  </li>
                ))}
              </ul>
            )}
            <form onSubmit={add} className="flex flex-col gap-5">
              <Field id="studio-name" label={t("projects.contractor.namePlaceholder")}>
                {(control) => (
                  <>
                    <Input {...control} list="studio-options" value={name} onChange={(e) => setName(e.target.value)} maxLength={255} autoComplete="off" />
                    <datalist id="studio-options">
                      {options.map((o) => <option key={o.id} value={o.name} />)}
                    </datalist>
                  </>
                )}
              </Field>
              {isNew && (
                <Field id="studio-phone" label={t("projects.contractor.phone")}>
                  {(control) => <Input {...control} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={50} autoComplete="off" />}
                </Field>
              )}
              <div className="flex justify-end">
                <Button type="submit" icon={IconPlus} loading={pending} disabled={!name.trim()}>
                  {t("common.add")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
