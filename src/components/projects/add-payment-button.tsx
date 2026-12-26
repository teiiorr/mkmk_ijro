"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPlus, IconX } from "@tabler/icons-react";
import { InvoicePicker, useInvoiceUpload } from "@/components/projects/invoice-files";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MoneyField } from "@/components/ui/money-field";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { FormMessage } from "@/components/ui-biib/FormMessage";
import { Input } from "@/components/ui-biib/Input";
import { Line } from "@/components/ui-biib/Line";
import { addStagePayment } from "@/server/actions/stages";

// Brauzerning mahalliy sanasi (xodimlar Toşkentda): YYYY-MM-DD.
const today = () => new Date().toLocaleDateString("sv-SE");

/** "Tölov qöşiş": loyiha sahifasida ham, bosqiç sahifasida ham bitta oyna. */
export function AddPaymentButton({ stageId, currency = "UZS" }: { stageId: string; currency?: string }) {
  const t = useTranslations();
  const router = useRouter();
  const invoices = useInvoiceUpload();
  const [open, setOpen] = useState(false);
  const [paid, setPaid] = useState(true);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function change(next: boolean) {
    if (saving) return;
    setOpen(next);
    setPaid(true);
    setAmount("");
    setDate(next ? today() : "");
    setNote("");
    setFiles([]);
    setError(null);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (!(value > 0)) {
      setError(t("projects.stagePayments.invalidAmount"));
      return;
    }
    // Katta faylni tölov yaratilmasdan oldin aytamiz: aks holda tölov fakturasiz qolib ketadi.
    const oversized = invoices.tooBig(files);
    if (oversized.length) {
      setError(oversized.join("; "));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await addStagePayment({ stageId, amount: value, currency, status: paid ? "paid" : "pending", paymentDate: date || null, note: note.trim() || null });
      if (!result.ok) {
        setError(t(`common.actionErrors.${result.error}` as "common.actionErrors.not_found"));
        return;
      }
      const failed = await invoices.upload(result.id, files);
      if (failed.length) toast.error(failed.join("; "));
      else toast.success(t("projects.money.saved"));
      setOpen(false);
      router.refresh();
    } catch {
      setError(t("common.error"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button variant="glass" icon={IconPlus} onClick={() => change(true)}>
        {t("projects.money.add")}
      </Button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{t("projects.money.add")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void save(e)} className="flex flex-col gap-5">
            <div role="group" aria-label={t("common.status")} className="segmented w-full">
              {[true, false].map((value) => (
                <button key={String(value)} type="button" aria-pressed={paid === value} onClick={() => setPaid(value)} className="segment flex-1">
                  {t(value ? "projects.money.paid" : "projects.stagePayments.pending")}
                </button>
              ))}
            </div>
            <MoneyField id="pay-amount" label={t("projects.money.amount")} value={amount} onValueChange={setAmount} required />
            <Field id="pay-date" label={t(paid ? "projects.money.date" : "projects.stagePayments.date")}>
              {(control) => <Input {...control} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}
            </Field>
            <Field id="pay-note" label={t("projects.money.note")}>
              {(control) => <Input {...control} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />}
            </Field>
            <div className="flex flex-col items-start gap-2">
              {files.map((file, i) => (
                <div key={`${file.name}-${i}`} className="flex w-full items-center gap-2">
                  <Line className="flex-1 text-[var(--ink)]">{file.name}</Line>
                  <Button variant="ghost" size="40" icon={IconX} iconOnly aria-label={`${t("common.delete")}: ${file.name}`} disabled={saving} onClick={() => setFiles((list) => list.filter((_, n) => n !== i))} />
                </div>
              ))}
              <InvoicePicker label={t("projects.stagePayments.attachInvoice")} disabled={saving} onPick={(picked) => setFiles((list) => [...list, ...picked])} />
            </div>
            <FormMessage id="pay-error" tone="error">{error}</FormMessage>
            {invoices.progressText && <p role="status" className="tabular-nums text-[var(--ink-3)]">{invoices.progressText}</p>}
            <DialogFooter>
              <Button variant="ghost" onClick={() => change(false)} disabled={saving}>{t("common.cancel")}</Button>
              <Button type="submit" loading={saving}>{t("common.save")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
