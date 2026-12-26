"use client";
import { useTranslations, useLocale } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Status } from "@/components/ui-biib/Status";
import {
  IconTrash as Trash2,
  IconPlus as Plus,
  IconCircleCheck as CheckCircle2,
  IconFileInvoice as FileInvoice,
  IconPaperclip as Paperclip,
  IconX as X,
} from "@tabler/icons-react";
import {
  addStagePayment,
  addStagePaymentFiles,
  deleteStagePayment,
  deleteStagePaymentFile,
  setStagePaymentStatus,
  updateStagePayment,
} from "@/server/actions/stages";
import { formatDate } from "@/lib/dates";

type Invoice = { id: string; url: string; name: string };

type Payment = {
  id: string;
  amount: string;
  currency: string;
  status: string;
  paidAt: Date | string | null;
  /** Qölda tanlangan sana, YYYY-MM-DD. */
  paymentDate?: string | null;
  /** Hisob-fakturalar, yuklangan tartibida (bir tölovga bir neça). */
  invoices?: Invoice[];
  /** Pulni körmaydiganlarga nom va havolalar örniga faqat fakturalar soni keladi. */
  invoiceCount?: number;
  note: string | null;
  createdAt: Date | string;
};

function money(amount: number, currency: string): string {
  return `${amount.toLocaleString("ru-RU")} ${currency}`;
}

// Brauzerning mahalliy sanasi (xodimlar Toşkentda): YYYY-MM-DD.
const today = () => new Date().toLocaleDateString("sv-SE");

const INVOICE_ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx,.xls,.xlsx";
// Server amali tanasi next.config.ts'da 30 MB bilan çeklangan (multipart qobiği uçun ozgina zaxira):
// kattaroq fayl serverga yetib bormaydi va prod'da tuşunarsiz umumiy xato beradi.
const MAX_INVOICE_BYTES = 30 * 1024 * 1024 - 64 * 1024;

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
  // false bölsa, barcha raqamlar "***" körinişida körsatiladi (pulni faqat ruxsat röyxatidagilar köradi).
  showMoney?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const confirm = useConfirm();
  const fmt = (amount: number, currency: string) => (showMoney ? money(amount, currency) : "***");
  const [pending, start] = useTransition();
  // Tölov yaratiş va fayl yuklaş tranzitsiyasiz boradi: hisoblagiç har bir fayldan keyin darhol
  // yangilanadi (tranzitsiya ichida u oxirigaça uşlab turilardi). Röyxatning özini Next oxirgi
  // amal tugagaç bir yöla yangilaydi, şuning uçun forma ham şunda tozalanadi.
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const locked = pending || busy !== null;
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const newFilesRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  // Yuklaş tugamaguncha sahifani yopiş yoki yangilaş qolgan fayllarni yöqotadi: brauzer ogohlantiradi.
  const uploading = busy !== null;
  useEffect(() => {
    if (!uploading) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);

  const paid = payments.filter((p) => p.status === "paid").reduce((a, p) => a + Number(p.amount), 0);
  const pendingSum = payments.filter((p) => p.status !== "paid").reduce((a, p) => a + Number(p.amount), 0);
  const currency = payments[0]?.currency ?? "UZS";
  const plannedPct = plannedAmount && plannedAmount > 0 ? Math.min(100, Math.round((paid / plannedAmount) * 100)) : null;
  const fullyPaid = plannedAmount != null && plannedAmount > 0 && paid >= plannedAmount;

  const shownDate = (p: Payment) =>
    p.paymentDate
      ? formatDate(`${p.paymentDate}T12:00:00+05:00`, locale)
      : formatDate((p.status === "paid" && p.paidAt ? p.paidAt : p.createdAt) as Date, locale);
  const invoiceCountOf = (p: Payment) => p.invoiceCount ?? p.invoices?.length ?? 0;

  const actionError = (code: string) => t(`common.actionErrors.${code}` as "common.actionErrors.not_found");
  const tooBig = (files: File[]) =>
    files.filter((f) => f.size > MAX_INVOICE_BYTES).map((f) => `${f.name}: ${actionError("file_too_large")}`);

  // Fayllar bittadan yuboriladi: har bir sörov hajm çegarasiga sig'adi, bitta faylning xatosi
  // qolganlarini töxtatmaydi; yuklanmaganlari nomi bilan körsatiladi.
  async function uploadFiles(paymentId: string, files: File[]) {
    const failed = tooBig(files);
    let uploaded = 0;
    for (const [i, file] of files.entries()) {
      if (file.size <= MAX_INVOICE_BYTES) {
        try {
          const r = await addStagePaymentFiles(paymentId, [file]);
          if (r.ok) uploaded++;
          else failed.push(`${file.name}: ${actionError(r.error)}`);
        } catch {
          failed.push(`${file.name}: ${actionError("upload_failed")}`);
        }
      }
      setBusy({ done: i + 1, total: files.length });
    }
    // Pulni körmaydigan muharrir fakturalar röyxatini körmaydi: natijani faqat şu xabardan biladi.
    if (uploaded > 0) toast.success(t("projects.stagePayments.invoicesAttached", { count: uploaded }));
    if (failed.length) setError(failed.join("; "));
  }

  async function add() {
    setError(null);
    const val = Number(amount);
    if (!val || val <= 0) { setError(t("projects.stagePayments.invalidAmount")); return; }
    const files = newFiles;
    // Katta faylni tölov yaratilmasdan oldin aytamiz: aks holda tölov fakturasiz qolib ketadi.
    const oversized = tooBig(files);
    if (oversized.length) { setError(oversized.join("; ")); return; }
    setBusy({ done: 0, total: files.length });
    try {
      const r = await addStagePayment({ stageId, amount: val, currency: "UZS", note: note || null, status: "pending", paymentDate: date || null });
      if (!r.ok) { setError(actionError(r.error)); return; }
      await uploadFiles(r.id, files);
      // Forma fayllar yuklanib bölgandan keyin tozalanadi: yangi tölov röyxatda paydo bölgan payt.
      setAmount(""); setNote(""); setDate(today()); setNewFiles([]);
      if (newFilesRef.current) newFilesRef.current.value = "";
    } catch {
      setError(t("common.error"));
    } finally {
      setBusy(null);
    }
  }

  async function attach(paymentId: string, files: File[]) {
    if (files.length === 0) return;
    setError(null);
    setBusy({ done: 0, total: files.length });
    try {
      await uploadFiles(paymentId, files);
    } finally {
      setBusy(null);
    }
  }

  function setDateOf(paymentId: string, paymentDate: string | null) {
    setError(null);
    start(async () => {
      try { await updateStagePayment({ paymentId, paymentDate }); }
      catch { setError(t("common.error")); }
    });
  }

  async function removeInvoice(invoice: Invoice) {
    const ok = await confirm({
      title: t("projects.stagePayments.removeInvoiceConfirm", { name: invoice.name }),
      confirmLabel: t("projects.stagePayments.removeInvoice"),
      tone: "danger",
    });
    if (!ok) return;
    setError(null);
    start(async () => {
      try {
        const r = await deleteStagePaymentFile(invoice.id);
        if (!r.ok) setError(actionError(r.error));
      } catch { setError(t("common.error")); }
    });
  }

  // Tölov bilan birga uning barça fakturalari diskdan öçadi: tasodifiy bosiş qaytarib bölmas.
  async function removePayment(p: Payment) {
    const ok = await confirm({
      title: t("projects.stagePayments.deletePaymentConfirm", { what: showMoney ? fmt(Number(p.amount), p.currency) : shownDate(p) }),
      description: t("projects.stagePayments.deletePaymentDetails", { count: invoiceCountOf(p) }),
      confirmLabel: t("common.delete"),
      tone: "danger",
    });
    if (!ok) return;
    setError(null);
    start(async () => {
      try { await deleteStagePayment(p.id); }
      catch { setError(t("common.error")); }
    });
  }

  const chosenLabel =
    newFiles.length === 0
      ? t("projects.stagePayments.invoice")
      : newFiles.length === 1
        ? t("projects.stagePayments.fileChosen", { name: newFiles[0].name })
        : t("projects.stagePayments.filesChosen", { n: newFiles.length });

  return (
    <div className="space-y-4">
      {/* jami / reja va tölangan — rangli raqamlar, ramkasiz */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-[var(--ink-2)]">{t("projects.stagePayments.paid")}</span>
          <span className="whitespace-nowrap font-bold tabular-nums text-[var(--success)]">{fmt(paid, currency)}</span>
        </div>
        {plannedAmount != null && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--ink-2)]">{t("projects.stagePayments.planned")}</span>
            <span className="whitespace-nowrap font-semibold tabular-nums text-[var(--ink)]">{fmt(plannedAmount, currency)}</span>
          </div>
        )}
        {pendingSum > 0 && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--ink-2)]">{t("projects.stagePayments.pending")}</span>
            <span className="whitespace-nowrap font-bold tabular-nums text-[var(--warning)]">{fmt(pendingSum, currency)}</span>
          </div>
        )}
        {plannedPct != null && (
          <>
            <div className="flex items-center justify-between pt-1 t-micro">
              <span className="font-semibold tabular-nums text-[var(--ink-3)]">{plannedPct}%</span>
              {fullyPaid && (
                <Status tone="success" className="gap-1">
                  <CheckCircle2 className="size-3.5" />
                  {t("projects.stagePayments.fullyPaid")}
                </Status>
              )}
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-3)]">
              <div className="h-full bg-[var(--success)] transition-[width] duration-300" style={{ width: `${plannedPct}%` }} />
            </div>
          </>
        )}
      </div>

      {/* röyxat — ajratuvchi qatorlar, summa holat böyicha ranglangan */}
      <ul className="-mt-1 divide-y divide-[var(--line)] border-t border-[var(--line)]">
        {payments.map((p) => {
          const invoices = p.invoices ?? [];
          const invoiceCount = invoiceCountOf(p);
          return (
            <li key={p.id} className="space-y-2 py-3">
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-bold tabular-nums ${p.status === "paid" ? "text-[var(--success)]" : "text-[var(--warning)]"}`}>
                    {fmt(Number(p.amount), p.currency)}
                  </p>
                  <p className="t-micro text-[var(--ink-3)] truncate">
                    {p.note ? `${p.note}, ` : ""}
                    {shownDate(p)}
                  </p>
                  {showMoney && invoices.length > 0 && (
                    <ul className="mt-1 space-y-0.5">
                      {invoices.map((inv) => (
                        <li key={inv.id} className="flex min-w-0 items-center gap-1">
                          <a
                            href={inv.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-w-0 items-center gap-1.5 t-micro font-semibold text-[var(--tint)] hover:underline"
                          >
                            <FileInvoice className="size-3.5 shrink-0" />
                            <span className="truncate">{inv.name}</span>
                          </a>
                          {canManage && (
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => removeInvoice(inv)}
                              aria-label={`${t("projects.stagePayments.removeInvoice")}: ${inv.name}`}
                              title={t("projects.stagePayments.removeInvoice")}
                              className="grid size-6 shrink-0 place-items-center rounded-[var(--radius-s)] text-[var(--ink-3)] transition-colors hover:text-[var(--danger)] disabled:opacity-50"
                            >
                              <X className="size-3.5" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  {!showMoney && invoiceCount > 0 && (
                    <p className="mt-1 inline-flex items-center gap-1.5 t-micro text-[var(--ink-3)]">
                      <FileInvoice className="size-3.5 shrink-0" />
                      {t("projects.stagePayments.invoiceCount", { count: invoiceCount })}
                    </p>
                  )}
                </div>
                {canManage && (
                  <Button variant="ghost" size="icon-sm" disabled={locked} aria-label={t("projects.stagePayments.deletePayment")} onClick={() => removePayment(p)}>
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </div>
              {canManage && (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="date"
                    aria-label={t("projects.stagePayments.date")}
                    value={p.paymentDate ?? ""}
                    onChange={(e) => setDateOf(p.id, e.target.value || null)}
                    disabled={locked}
                    className="h-9 w-[10.5rem] flex-none"
                  />
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--line)] px-3 text-sm font-semibold text-[var(--ink-2)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--ink)] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
                    <Paperclip className="size-4 shrink-0" />
                    {t("projects.stagePayments.attachInvoice")}
                    <input
                      type="file"
                      multiple
                      accept={INVOICE_ACCEPT}
                      className="sr-only"
                      disabled={locked}
                      onChange={(e) => {
                        void attach(p.id, Array.from(e.target.files ?? []));
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              )}
              {canManage && (
                <Button
                  variant={p.status === "paid" ? "ghost" : "outline"}
                  size="sm"
                  className="w-full"
                  disabled={locked}
                  onClick={() => start(async () => { await setStagePaymentStatus(p.id, p.status === "paid" ? "pending" : "paid"); })}
                >
                  {p.status === "paid" ? t("projects.stagePayments.markPending") : t("projects.stagePayments.markPaid")}
                </Button>
              )}
            </li>
          );
        })}
        {payments.length === 0 && <li className="py-3 t-small text-[var(--ink-3)]">{t("projects.stagePayments.empty")}</li>}
      </ul>

      {/* qöşiş — tor ustunlarda çiroyli tarzda qatorga öradi */}
      {canManage && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <MoneyInput placeholder={t("projects.stagePayments.amount")} value={amount} onValueChange={setAmount} disabled={locked} className="w-36 flex-none" />
            <Input
              type="date"
              aria-label={t("projects.stagePayments.date")}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={locked}
              className="w-[10.5rem] flex-none"
            />
            <Input
              placeholder={t("projects.stagePayments.note")}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              disabled={locked}
              className="flex-1 min-w-[150px]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-10 min-w-0 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-dashed border-[var(--line-strong)] px-3 text-sm font-semibold text-[var(--ink-2)] transition-colors hover:text-[var(--ink)] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
              <Paperclip className="size-4 shrink-0" />
              <span className="truncate">{chosenLabel}</span>
              <input
                ref={newFilesRef}
                type="file"
                multiple
                accept={INVOICE_ACCEPT}
                className="sr-only"
                disabled={locked}
                onChange={(e) => setNewFiles(Array.from(e.target.files ?? []))}
              />
            </label>
            <Button onClick={() => void add()} disabled={locked} className="ml-auto flex-none"><Plus className="size-4" />{t("projects.stagePayments.add")}</Button>
          </div>
        </div>
      )}
      {busy && busy.total > 0 && (
        <p role="status" className="t-small tabular-nums text-[var(--ink-3)]">
          {t("projects.stagePayments.uploading", { done: busy.done, total: busy.total })}
        </p>
      )}
      {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
    </div>
  );
}
