"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPlus, IconReceipt, IconTrash } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { MoneyBar } from "@/components/projects/money-bar";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MoneyField } from "@/components/ui/money-field";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { FormMessage } from "@/components/ui-biib/FormMessage";
import { Input } from "@/components/ui-biib/Input";
import { IconTile, Row, Rows, RowText } from "@/components/ui-biib/Rows";
import { moneyText } from "@/lib/money-text";
import { addSmetaItem, deleteSmetaItem, updateSmetaItem } from "@/server/actions/smeta";
import type { ProjectSmeta, SmetaItem } from "@/server/queries/smeta";

/**
 * Loyiha smetasi: tepada jami reja va sarflangani, pastida har bir xarajat. Muharrir qatorni bosib
 * özgartiradi. Faqat pulni körişga ruxsati borlarga çiqadi (loyiha sahifasida tekşiriladi).
 */
export function SmetaSection({ projectId, smeta, currency, canEdit }: { projectId: string; smeta: ProjectSmeta; currency: string; canEdit: boolean }) {
  const t = useTranslations();
  const [editing, setEditing] = useState<SmetaItem | "new" | null>(null);
  const { items, totals } = smeta;

  return (
    <div className="flex flex-col gap-5">
      {totals.perCurrency.map((total) => (
        <div key={total.currency}>
          <p className="t-small text-[var(--ink-3)]">{t("projects.smeta.planned")}</p>
          <p className="t-h3 mb-3 tabular-nums text-[var(--ink)]">{moneyText(t, total.planned, total.currency)}</p>
          <MoneyBar
            share={total.planned > 0 ? (total.actual / total.planned) * 100 : 0}
            left={{ label: t("projects.smeta.actual"), value: moneyText(t, total.actual, total.currency) }}
            right={{ label: t(total.variance < 0 ? "projects.smeta.over" : "projects.money.left"), value: moneyText(t, Math.abs(total.variance), total.currency) }}
          />
        </div>
      ))}

      {items.length === 0 ? (
        <EmptyState compact icon={IconReceipt} title={t("projects.smeta.empty")} />
      ) : (
        <Rows>
          {items.map((item) => (
            <Row key={item.id} onClick={canEdit ? () => setEditing(item) : undefined}>
              <IconTile icon={IconReceipt} />
              <RowText
                title={item.category}
                sub={[item.actualAmount != null && `${t("projects.smeta.actual")}: ${moneyText(t, Number(item.actualAmount), item.currency)}`, item.description].filter(Boolean).join(", ")}
                aside={<span className="font-medium text-[var(--ink)]">{moneyText(t, Number(item.plannedAmount), item.currency)}</span>}
              />
            </Row>
          ))}
        </Rows>
      )}

      {canEdit && (
        <div className="flex justify-end">
          <Button variant="glass" icon={IconPlus} onClick={() => setEditing("new")}>{t("projects.smeta.add")}</Button>
        </div>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        {editing && (
          <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
            <SmetaForm projectId={projectId} item={editing === "new" ? null : editing} currency={currency} onClose={() => setEditing(null)} />
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

function SmetaForm({ projectId, item, currency, onClose }: { projectId: string; item: SmetaItem | null; currency: string; onClose: () => void }) {
  const t = useTranslations();
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState(item?.category ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [planned, setPlanned] = useState(item ? String(Number(item.plannedAmount)) : "");
  const [actual, setActual] = useState(item?.actualAmount != null ? String(Number(item.actualAmount)) : "");

  const run = (action: () => Promise<{ ok: true } | { ok: false; error: string }>) => {
    setError(null);
    start(async () => {
      try {
        const result = await action();
        if (!result.ok) return setError(t(`common.actionErrors.${result.error}` as "common.actionErrors.not_found"));
        toast.success(t("common.saved"));
        onClose();
        router.refresh();
      } catch {
        setError(t("common.error"));
      }
    });
  };

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!category.trim()) return setError(t("projects.smeta.categoryRequired"));
    const values = { category: category.trim(), description: description.trim() || null, plannedAmount: Number(planned) || 0, actualAmount: actual ? Number(actual) : null, currency: item?.currency ?? currency };
    run(() => (item ? updateSmetaItem({ id: item.id, ...values }) : addSmetaItem({ projectId, ...values })));
  }

  async function remove() {
    if (item && (await confirm({ title: t("projects.smeta.confirmDelete", { name: item.category }), confirmLabel: t("common.delete"), tone: "danger" }))) run(() => deleteSmetaItem(item.id));
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t(item ? "projects.smeta.editTitle" : "projects.smeta.add")}</DialogTitle>
      </DialogHeader>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <Field id="smeta-category" label={t("projects.smeta.category")} required>
          {(control) => <Input {...control} value={category} onChange={(e) => setCategory(e.target.value)} maxLength={120} autoComplete="off" />}
        </Field>
        <MoneyField id="smeta-planned" label={t("projects.smeta.planned")} value={planned} onValueChange={setPlanned} />
        <MoneyField id="smeta-actual" label={t("projects.smeta.actual")} value={actual} onValueChange={setActual} />
        <Field id="smeta-note" label={t("projects.smeta.description")}>
          {(control) => <Input {...control} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} autoComplete="off" />}
        </Field>
        <FormMessage id="smeta-error" tone="error">{error}</FormMessage>
        <DialogFooter>
          {item ? (
            <Button variant="ghost" danger icon={IconTrash} disabled={pending} onClick={() => void remove()}>{t("common.delete")}</Button>
          ) : (
            <Button variant="ghost" disabled={pending} onClick={onClose}>{t("common.cancel")}</Button>
          )}
          <Button type="submit" loading={pending}>{t(item ? "common.save" : "common.add")}</Button>
        </DialogFooter>
      </form>
    </>
  );
}
