"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPaperclip } from "@tabler/icons-react";
import { fileArg } from "@/lib/files/send";
import { addStagePaymentFiles } from "@/server/actions/stages";

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.heic,.doc,.docx,.xls,.xlsx";
// Server amali tanasi next.config.ts'da 30 MB bilan çeklangan (multipart qobiği uçun ozgina zaxira):
// kattaroq fayl serverga yetib bormaydi va prod'da tuşunarsiz umumiy xato beradi.
const MAX_BYTES = 30 * 1024 * 1024 - 64 * 1024;

/** Hisob-fakturalarni bittadan yuklaydi: bittasining xatosi qolganlarini töxtatmaydi. */
export function useInvoiceUpload() {
  const t = useTranslations();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const uploading = progress !== null;

  // Yuklaş tugamaguncha sahifani yopiş qolgan fayllarni yöqotadi: brauzer ogohlantiradi.
  useEffect(() => {
    if (!uploading) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);

  const actionError = (code: string) => t(`common.actionErrors.${code}` as "common.actionErrors.not_found");
  const tooBig = (files: File[]) => files.filter((f) => f.size > MAX_BYTES).map((f) => `${f.name}: ${actionError("file_too_large")}`);

  /** Yuklanmagan fayllar xatolarini qaytaradi; hammasi yuklansa, böş röyxat. */
  async function upload(paymentId: string, files: File[]): Promise<string[]> {
    if (files.length === 0) return [];
    const failed = tooBig(files);
    let uploaded = 0;
    setProgress({ done: 0, total: files.length });
    try {
      for (const [i, file] of files.entries()) {
        if (file.size <= MAX_BYTES) {
          try {
            const result = await addStagePaymentFiles(paymentId, [await fileArg(file)]);
            if (result.ok) uploaded++;
            else failed.push(`${file.name}: ${actionError(result.error)}`);
          } catch {
            failed.push(`${file.name}: ${actionError("upload_failed")}`);
          }
        }
        setProgress({ done: i + 1, total: files.length });
      }
    } finally {
      setProgress(null);
    }
    if (uploaded > 0) toast.success(t("projects.stagePayments.invoicesAttached", { count: uploaded }));
    return failed;
  }

  const progressText = progress && t("projects.stagePayments.uploading", progress);
  return { uploading, progressText, tooBig, upload };
}

/** Faktura tanlaş tugmasi: bir yöla bir neçta fayl olişi mumkin. */
export function InvoicePicker({ label, disabled, onPick }: { label: string; disabled?: boolean; onPick: (files: File[]) => void }) {
  return (
    <label className="ui-button relative inline-flex cursor-pointer items-center justify-center has-[:disabled]:pointer-events-none has-[:disabled]:opacity-60" data-variant="glass" data-size="48" data-icon="start">
      <span aria-hidden className="btn-icon"><IconPaperclip size={20} stroke={1.75} /></span>
      <span className="text-trim">{label}</span>
      <input
        type="file"
        multiple
        accept={ACCEPT}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          onPick(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
    </label>
  );
}
