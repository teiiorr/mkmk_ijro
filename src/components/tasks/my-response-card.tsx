"use client";
import { useRef, useState, useTransition } from "react";
import { useTranslations, useLocale } from "next-intl";
import { toast } from "sonner";
import { IconPencil, IconSend2, IconX } from "@tabler/icons-react";
import { FileRow } from "@/components/files/file-list";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { FileInput } from "@/components/ui/file-input";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Field } from "@/components/ui-biib/Field";
import { Section } from "@/components/ui-biib/Section";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { Textarea } from "@/components/ui-biib/Textarea";
import { fileArg } from "@/lib/files/send";
import { submitTaskResponse, withdrawTaskResponse } from "@/server/actions/tasks";
import { formatDateTime } from "@/lib/dates";

type Props = {
  taskId: string;
  myStatus: string;
  responseText: string | null;
  responseFileUrl: string | null;
  responseFileName: string | null;
  responseSubmittedAt: Date | string | null;
  /** Topşiriq yopilgan: javob endi kutilmaydi. */
  taskClosed?: boolean;
  /** Serverda LibreOffice bor: Word, PowerPoint, Excel ham PDF'ga aylanadi (rasmlar doim). */
  convertsOffice?: boolean;
};

export function MyResponseCard({ taskId, myStatus, responseText, responseFileUrl, responseFileName, responseSubmittedAt, taskClosed = false, convertsOffice = false }: Props) {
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
        const res = await submitTaskResponse({ taskId, responseText: text, keepFile: wasEditing && !dropFile }, file && (await fileArg(file)));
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

  const closedForMe = taskClosed && myStatus !== "completed";
  // Rad etilganda server ijroçini darhol in_progress holatiga qaytaradi (yangi javob yozsin), eski
  // javob esa saqlanadi. Javobi bor, lekin tekşiruvda ham, qabul qilingan ham emas: qaytarilgan.
  const returned = !!responseSubmittedAt && (myStatus === "rejected" || myStatus === "in_progress");
  // Tekşiruvdagi javobni ijroçi tahrirlaşi (toldiriş) yoki qaytarib olişi mumkin; qabul qilingani yopiq.
  const reviewing = !!responseSubmittedAt && myStatus === "under_review" && !closedForMe;
  const keptFile = editing && !!responseSubmittedAt && !!responseFileUrl && !dropFile;
  const status: { tone: StatusTone; label: string } | null =
    myStatus === "completed"
      ? { tone: "success", label: t("tasks.response.approved") }
      : myStatus === "under_review"
        ? { tone: "warning", label: t("tasks.response.underReview") }
        : returned
          ? { tone: "danger", label: t("tasks.review.returned") }
          : null;

  return (
    <Section title={t("tasks.response.title")} action={status && <Status tone={status.tone}>{status.label}</Status>}>
      <Card className="flex flex-col gap-4">
        {responseSubmittedAt && !editing ? (
          <>
            <div>
              <p className="whitespace-pre-wrap text-[var(--ink)] [overflow-wrap:anywhere]">{responseText}</p>
              <p className="t-small mt-1 tabular-nums text-[var(--ink-3)]">{formatDateTime(responseSubmittedAt, locale)}</p>
            </div>
            {responseFileUrl && (
              <ul>
                <FileRow href={responseFileUrl} name={responseFileName ?? t("common.file")} />
              </ul>
            )}
            {((returned && !closedForMe) || reviewing) && (
              <div className="flex flex-wrap justify-end gap-2">
                {reviewing && <Button variant="ghost" danger disabled={pending} onClick={() => void withdraw()}>{t("tasks.response.withdrawBtn")}</Button>}
                <Button variant={returned ? "primary" : "glass"} icon={IconPencil} disabled={pending} onClick={startEditing}>{t(returned ? "tasks.response.resubmitBtn" : "tasks.response.editBtn")}</Button>
              </div>
            )}
          </>
        ) : closedForMe ? (
          <p className="text-[var(--ink-2)]">{t("tasks.response.closed")}</p>
        ) : (
          <form onSubmit={onSubmit} className="flex flex-col gap-5">
            <Field id="task-response" label={t("tasks.response.placeholder")} required>
              {(control) => <Textarea {...control} value={text} onChange={(e) => setText(e.target.value)} rows={4} />}
            </Field>
            {keptFile && (
              <ul>
                <FileRow href={responseFileUrl!} name={responseFileName ?? t("common.file")} sub={t("tasks.response.replaceHint")}>
                  <Button iconOnly variant="ghost" icon={IconX} className="-mr-3" aria-label={t("tasks.response.removeFile")} onClick={() => setDropFile(true)} />
                </FileRow>
              </ul>
            )}
            <FileInput ref={fileRef} hint={t(convertsOffice ? "tasks.response.pdfHintAll" : "tasks.response.pdfHintImages")} />
            <div className="flex flex-wrap justify-end gap-2">
              {editing && (
                <Button variant="ghost" disabled={pending} onClick={() => { setEditing(false); setText(""); }}>{t("common.cancel")}</Button>
              )}
              <Button type="submit" icon={IconSend2} loading={pending} disabled={!text.trim()}>{t("common.send")}</Button>
            </div>
          </form>
        )}
      </Card>
    </Section>
  );
}
