"use client";
import { useRef, useState, useTransition } from "react";
import { useTranslations, useLocale } from "next-intl";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { FileInput } from "@/components/ui/file-input";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { IconRosetteDiscountCheck as BadgeCheck, IconFileText as FileText, IconX as X } from "@tabler/icons-react";
import { submitTaskResponse, withdrawTaskResponse } from "@/server/actions/tasks";
import { formatDateTime } from "@/lib/dates";
import { DeadlineRequestDialog } from "@/components/staff/task-edit/deadline-request-dialog";

type Props = {
  taskId: string;
  myStatus: string;
  responseText: string | null;
  responseFileUrl: string | null;
  responseFileName: string | null;
  responseSubmittedAt: Date | string | null;
  /** Current deadline as a Tashkent calendar date ('YYYY-MM-DD'); enables the extension request. */
  deadlineDate?: string | null;
  /** The viewer's own pending deadline-extension request, if any. */
  pendingDeadlineRequest?: { id: string; requestedDate: string; reason: string } | null;
  /** Topşiriq boşqa ijroçi bajargani uçun yopilgan: javob endi kutilmaydi. */
  taskClosed?: boolean;
  /** Serverda LibreOffice bor: Word, PowerPoint, Excel ham PDF'ga aylanadi (rasmlar doim). */
  convertsOffice?: boolean;
};

export function MyResponseCard({ taskId, myStatus, responseText, responseFileUrl, responseFileName, responseSubmittedAt, deadlineDate, pendingDeadlineRequest, taskClosed = false, convertsOffice = false }: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const [text, setText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  // Tahrirlaşda joriy fayl saqlanadi; foydalanuvçi uni olib taşlaşi yoki yangisi bilan almaştirişi mumkin.
  const [dropFile, setDropFile] = useState(false);
  const actionError = (code: string) => t(`common.actionErrors.${code}` as "common.actionErrors.not_found");

  // Tahrirlaş avvalgi matndan boşlanadi: qöşimça yozish uçun hammasini qayta terish shart emas.
  function startEditing() {
    setText(responseText ?? "");
    setDropFile(false);
    setEditing(true);
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!text.trim()) return;
    const file = fileRef.current?.files?.[0] ?? null;
    const wasEditing = editing && !!responseSubmittedAt;
    start(async () => {
      try {
        const res = await submitTaskResponse({ taskId, responseText: text, keepFile: wasEditing && !dropFile }, file);
        if (!res.ok) {
          toast.error(t("tasks.response.error"), { description: actionError(res.error) });
          return;
        }
        toast.success(t(wasEditing && myStatus === "under_review" ? "tasks.response.updated" : "tasks.response.submitted"), {
          description: t("tasks.response.submittedDescription"),
        });
        setText("");
        setEditing(false);
        if (fileRef.current) fileRef.current.value = "";
      } catch {
        toast.error(t("tasks.response.error"), { description: t("common.error") });
      }
    });
  }

  async function withdraw() {
    const ok = await confirm({
      title: t("tasks.response.withdrawConfirm"),
      description: t("tasks.response.withdrawDetails"),
      confirmLabel: t("tasks.response.withdrawBtn"),
      tone: "danger",
    });
    if (!ok) return;
    start(async () => {
      try {
        const res = await withdrawTaskResponse(taskId);
        if (!res.ok) { toast.error(actionError(res.error)); return; }
        toast.success(t("tasks.response.withdrawn"));
        setEditing(false);
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  const fmt = (d: Date | string | null) => (d ? formatDateTime(d, locale) : "—");
  const closedForMe = taskClosed && myStatus !== "completed";
  // Rad etilganda server ijroçini darhol in_progress holatiga qaytaradi (yangi javob yozsin), eski
  // javob esa saqlanadi. Javobi bor, lekin tekşiruvda ham, qabul qilingan ham emas: qaytarilgan.
  const returned = !!responseSubmittedAt && (myStatus === "rejected" || myStatus === "in_progress");
  // Tekşiruvdagi javobni ijroçi tahrirlaşi (toldiriş) yoki qaytarib olişi mumkin; qabul qilingani yopiq.
  const reviewing = !!responseSubmittedAt && myStatus === "under_review" && !closedForMe;
  const keptFile = editing && !!responseSubmittedAt && !!responseFileUrl && !dropFile;

  return (
    <Card className="overflow-hidden">
      <div className="px-7 pt-6 pb-4 flex items-center justify-between">
        <h3 className="text-lg font-bold tracking-tight">{t("tasks.response.title")}</h3>
        {myStatus === "completed" && (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--success)]">
            <BadgeCheck className="size-4" /> {t("tasks.response.approved")}
          </span>
        )}
        {myStatus === "under_review" && (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--warning)]">
            {t("tasks.response.underReview")}
          </span>
        )}
        {returned && (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--danger)]">
            {t("tasks.response.rejected")}
          </span>
        )}
      </div>

      <div className="px-7 pb-6 space-y-3">
        {responseSubmittedAt && !editing ? (
          <div className="space-y-2">
            <p className="text-[15px] whitespace-pre-wrap leading-relaxed">{responseText}</p>
            {responseFileUrl && (
              <a href={responseFileUrl} className="inline-flex items-center gap-2 text-sm text-[var(--primary)] hover:underline">
                <FileText className="size-4" /> {responseFileName ?? "Fayl"}
              </a>
            )}
            <p className="text-[12px] text-[var(--muted)] tabular">{fmt(responseSubmittedAt)}</p>
            {returned && !closedForMe && (
              <Button variant="outline" onClick={startEditing}>{t("tasks.response.resubmitBtn")}</Button>
            )}
            {reviewing && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button variant="outline" disabled={pending} onClick={startEditing}>{t("tasks.response.editBtn")}</Button>
                <Button variant="ghost" disabled={pending} onClick={withdraw} className="text-[var(--danger)]">
                  {t("tasks.response.withdrawBtn")}
                </Button>
              </div>
            )}
          </div>
        ) : closedForMe ? (
          <p className="text-sm text-[var(--muted)]">{t("tasks.response.closed")}</p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3">
            <Textarea
              placeholder={t("tasks.response.placeholder")}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
            />
            {keptFile && (
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <FileText className="size-4 shrink-0 text-[var(--muted)]" />
                <span className="truncate">{t("tasks.response.currentFile", { name: responseFileName ?? "Fayl" })}</span>
                <button
                  type="button"
                  onClick={() => setDropFile(true)}
                  aria-label={t("tasks.response.removeFile")}
                  title={t("tasks.response.removeFile")}
                  className="grid size-6 shrink-0 place-items-center rounded-[var(--radius-s)] text-[var(--muted)] transition-colors hover:text-[var(--danger)]"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}
            <FileInput ref={fileRef} />
            <p className="text-[12px] text-[var(--muted)]">{t(convertsOffice ? "tasks.response.pdfHintAll" : "tasks.response.pdfHintImages")}</p>
            {keptFile && <p className="text-[12px] text-[var(--muted)]">{t("tasks.response.replaceHint")}</p>}
            <div className="flex justify-end gap-2 pt-1">
              {editing && (
                <Button type="button" variant="ghost" size="lg" disabled={pending} onClick={() => { setEditing(false); setText(""); }}>
                  {t("common.cancel")}
                </Button>
              )}
              <Button type="submit" disabled={pending || !text.trim()} size="lg">
                {t("common.send")}
              </Button>
            </div>
          </form>
        )}
        {!closedForMe && ["todo", "in_progress", "rejected"].includes(myStatus) && typeof deadlineDate === "string" && (
          <DeadlineRequestDialog taskId={taskId} currentDeadlineDate={deadlineDate} pending={pendingDeadlineRequest ?? null} />
        )}
      </div>
    </Card>
  );
}
