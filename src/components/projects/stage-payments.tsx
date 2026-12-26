"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconCash, IconCheck, IconTrash, IconX } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { FileRow } from "@/components/files/file-list";
import { AddPaymentButton } from "@/components/projects/add-payment-button";
import { InvoicePicker, useInvoiceUpload } from "@/components/projects/invoice-files";
import { MoneyBar } from "@/components/projects/money-bar";
import { formatMoney } from "@/components/staff/payments-register/format";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { FormMessage } from "@/components/ui-biib/FormMessage";
import { Input } from "@/components/ui-biib/Input";
import { IconTile, Row, Rows, RowText } from "@/components/ui-biib/Rows";
import { Status } from "@/components/ui-biib/Status";
import { formatDate } from "@/lib/dates";
import { moneyText } from "@/lib/money-text";
import { MONEY_MASK } from "@/lib/permissions/project-editors";
import { deleteStagePayment, deleteStagePaymentFile, setStagePaymentStatus, updateStagePayment } from "@/server/actions/stages";

type Invoice = { id: string; url: string; name: string };

type Payment = {
  id: string;
  amount: string;
  currency: string;
  status: string;
  paidAt: Date | string | null;
  /** Qölda tanlangan sana, YYYY-MM-DD. */
  paymentDate?: string | null;
  invoices?: Invoice[];
  /** Pulni körmaydiganlarga nom va havolalar örniga faqat fakturalar soni keladi. */
  invoiceCount?: number;
  note: string | null;
  createdAt: Date | string;
};

/** Bosqiç tölovlari: qança kerak va qança ötkazilgan, pastida har bir tölov. Tafsiloti qatorni bosganda oçiladi. */
export function StagePayments({
  stageId,
  payments,
  plannedAmount,
  canManage,
  showMoney = true,
}: {
  stageId: string;
  payments: Payment[];
  plannedAmount: number | null;
  canManage: boolean;
  // false bölsa, summalar yaşirin (pulni faqat ruxsat röyxatidagilar köradi).
  showMoney?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [openId, setOpenId] = useState<string | null>(null);
  const currency = payments[0]?.currency ?? "UZS";
  const money = (amount: number, unit = currency) => (showMoney ? moneyText(t, amount, unit) : MONEY_MASK);
  const sum = (paid: boolean) => payments.filter((p) => (p.status === "paid") === paid).reduce((total, p) => total + Number(p.amount), 0);
  const paid = sum(true);
  const pending = sum(false);
  const needed = plannedAmount && plannedAmount > 0 ? plannedAmount : null;
  const base = needed ?? paid + pending;

  // Tölangan, lekin sanasi nomaʼlum bölsa, kiritilgan kun tölov sanasi qilib körsatilmaydi.
  const dateText = (p: Payment) =>
    p.paymentDate ? formatDate(`${p.paymentDate}T12:00:00+05:00`, locale) : p.status === "paid" && p.paidAt ? formatDate(p.paidAt as Date, locale) : t("staffX.paymentsRegister.dateUnknown");
  const current = payments.find((p) => p.id === openId) ?? null;

  return (
    <div className="flex flex-col gap-5">
      {base > 0 && (
        <div>
          {needed && (
            <>
              <p className="t-small text-[var(--ink-3)]">{t("projects.money.needed")}</p>
              <p className="t-h3 mb-3 tabular-nums text-[var(--ink)]">{money(needed)}</p>
            </>
          )}
          <MoneyBar
            share={showMoney ? (paid / base) * 100 : 0}
            left={{ label: t("projects.money.paid"), value: money(paid) }}
            right={needed ? { label: t("projects.money.left"), value: paid >= needed ? t("projects.money.full") : money(needed - paid) } : { label: t("projects.stagePayments.pending"), value: money(pending) }}
          />
        </div>
      )}

      {payments.length === 0 ? (
        <EmptyState compact icon={IconCash} title={t("projects.stagePayments.empty")} />
      ) : (
        <Rows>
          {payments.map((p) => {
            const count = p.invoiceCount ?? p.invoices?.length ?? 0;
            return (
              <Row key={p.id} onClick={() => setOpenId(p.id)}>
                <IconTile icon={IconCash} />
                <RowText
                  strong
                  title={money(Number(p.amount), p.currency)}
                  sub={[dateText(p), p.note, count > 0 && t("projects.stagePayments.invoiceCount", { count })].filter(Boolean).join(", ")}
                  status={<PaymentStatus paid={p.status === "paid"} />}
                />
              </Row>
            );
          })}
        </Rows>
      )}

      {canManage && (
        <div className="flex justify-end">
          <AddPaymentButton stageId={stageId} />
        </div>
      )}

      <Dialog open={current !== null} onOpenChange={(open) => !open && setOpenId(null)}>
        {current && (
          <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
            <PaymentDetails payment={current} canManage={canManage} amount={showMoney ? formatMoney(Number(current.amount), current.currency) : MONEY_MASK} date={dateText(current)} onClose={() => setOpenId(null)} />
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

function PaymentStatus({ paid }: { paid: boolean }) {
  const t = useTranslations("projects");
  return <Status tone={paid ? "success" : "warning"}>{t(paid ? "money.paid" : "stagePayments.pending")}</Status>;
}

function PaymentDetails({ payment: p, canManage, amount, date, onClose }: { payment: Payment; canManage: boolean; amount: string; date: string; onClose: () => void }) {
  const t = useTranslations();
  const router = useRouter();
  const confirm = useConfirm();
  const uploads = useInvoiceUpload();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const locked = pending || uploads.uploading;
  const paid = p.status === "paid";
  const invoices = p.invoices ?? [];
  const count = p.invoiceCount ?? invoices.length;

  const run = (action: () => Promise<{ ok: boolean; error?: string } | void>, message: string, close = false) => {
    setError(null);
    start(async () => {
      try {
        const result = await action();
        if (result && !result.ok) {
          setError(t(`common.actionErrors.${result.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(message);
        if (close) onClose();
        router.refresh();
      } catch {
        setError(t("common.error"));
      }
    });
  };

  async function attach(files: File[]) {
    setError(null);
    const failed = await uploads.upload(p.id, files);
    if (failed.length) setError(failed.join("; "));
    router.refresh();
  }

  async function removeInvoice(invoice: Invoice) {
    const yes = await confirm({ title: t("projects.stagePayments.removeInvoiceConfirm", { name: invoice.name }), confirmLabel: t("common.delete"), tone: "danger" });
    if (yes) run(() => deleteStagePaymentFile(invoice.id), t("projects.stageDocs.deleted"));
  }

  // Tölov bilan birga uning hamma fakturalari ham öçadi: tasodifiy bosiş qaytarib bölmas.
  async function removePayment() {
    const yes = await confirm({
      title: t("projects.stagePayments.deletePaymentConfirm", { what: amount }),
      description: t("projects.stagePayments.deletePaymentDetails", { count }),
      confirmLabel: t("common.delete"),
      tone: "danger",
    });
    if (yes) run(() => deleteStagePayment(p.id), t("projects.stagePayments.deleted"), true);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="tabular-nums">{amount}</DialogTitle>
        <div><PaymentStatus paid={paid} /></div>
      </DialogHeader>
      <div className="flex flex-col gap-5">
        {canManage ? (
          <Field id="payment-date" label={t("projects.stagePayments.date")}>
            {(control) => (
              <Input
                {...control}
                type="date"
                key={p.paymentDate ?? ""}
                defaultValue={p.paymentDate ?? ""}
                disabled={locked}
                onBlur={(e) => {
                  const next = e.target.value || null;
                  if (next !== (p.paymentDate ?? null)) run(() => updateStagePayment({ paymentId: p.id, paymentDate: next }), t("common.saved"));
                }}
              />
            )}
          </Field>
        ) : (
          <div>
            <p className="t-small text-[var(--ink-3)]">{t("projects.stagePayments.date")}</p>
            <p className="font-medium text-[var(--ink)]">{date}</p>
          </div>
        )}
        {p.note && (
          <div>
            <p className="t-small text-[var(--ink-3)]">{t("projects.stagePayments.note")}</p>
            <p className="text-[var(--ink)] [overflow-wrap:anywhere]">{p.note}</p>
          </div>
        )}
        {count > 0 && (
          <div>
            <p className="t-small text-[var(--ink-3)]">{t("projects.stagePayments.invoiceCount", { count })}</p>
            {invoices.length > 0 && (
              <ul className="divide-y divide-[var(--line)]">
                {invoices.map((invoice) => (
                  <FileRow key={invoice.id} href={invoice.url} name={invoice.name}>
                    {canManage && <Button variant="ghost" icon={IconX} iconOnly className="-mr-3" disabled={locked} aria-label={`${t("projects.stagePayments.removeInvoice")}: ${invoice.name}`} onClick={() => void removeInvoice(invoice)} />}
                  </FileRow>
                ))}
              </ul>
            )}
          </div>
        )}
        {canManage && (
          <div>
            <InvoicePicker label={t("projects.stagePayments.attachInvoice")} disabled={locked} onPick={(files) => void attach(files)} />
          </div>
        )}
        {uploads.progressText && <p role="status" className="tabular-nums text-[var(--ink-3)]">{uploads.progressText}</p>}
        <FormMessage id="payment-error" tone="error">{error}</FormMessage>
        {canManage && (
          <DialogFooter>
            <Button variant="ghost" danger icon={IconTrash} disabled={locked} onClick={() => void removePayment()}>{t("common.delete")}</Button>
            {paid ? (
              <Button variant="glass" loading={pending} disabled={locked} onClick={() => run(() => setStagePaymentStatus(p.id, "pending"), t("common.saved"))}>{t("projects.stagePayments.pending")}</Button>
            ) : (
              <Button icon={IconCheck} loading={pending} disabled={locked} onClick={() => run(() => setStagePaymentStatus(p.id, "paid"), t("common.saved"))}>{t("projects.money.paid")}</Button>
            )}
          </DialogFooter>
        )}
      </div>
    </>
  );
}
