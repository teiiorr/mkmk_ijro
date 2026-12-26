"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  IconCheck as Check,
  IconDownload as Download,
  IconEye as Eye,
  IconHeartHandshake as Handshake,
  IconLoader2 as Loader2,
  IconSend as Send,
  IconX as X,
} from "@tabler/icons-react";
import { Card } from "@/components/ui-biib/Card";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { FileKindIcon } from "@/components/files/file-kind-icon";
import { AttachmentDropzone } from "@/components/tasks/attachment-queue";
import { formatDateTime } from "@/lib/dates";
import { shortName } from "@/lib/names";
import { fileTypeLabel, humanSize, inlinePreviewMime, isBlockedUpload } from "@/lib/files/file-kind";
import {
  decideContribution,
  sendContribution,
  respondWithContribution,
  withdrawContribution,
} from "@/server/actions/task-contributions";

export type HelpRequestView = {
  requesterId: string;
  requesterName: string;
  requesterAvatarUrl: string | null;
  content: string;
  createdAt: string;
};

export type HelpFileView = {
  id: string;
  fromUserId: string;
  fromName: string;
  fromAvatarUrl: string | null;
  toUserId: string;
  toName: string;
  note: string | null;
  fileName: string;
  fileSize: number | null;
  status: "pending" | "approved" | "rejected";
  usedAsResponseAt: string | null;
  createdAt: string;
};

const STATUS_TONE: Record<HelpFileView["status"], StatusTone> = { pending: "warning", approved: "success", rejected: "danger" };

const iconButton =
  "grid size-10 shrink-0 place-items-center rounded-[var(--radius-s)] text-[var(--ink-3)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--ink)]";

function useErrorToast() {
  const t = useTranslations();
  return (code: string): void => {
    toast.error(t(`common.actionErrors.${code}` as "common.actionErrors.not_found"));
  };
}

/** Fayl qatori: tur belgisi, nom (köriş), hajm va yuklab oliş. */
function FileLine({ file }: { file: HelpFileView }) {
  const t = useTranslations();
  const viewable = !!inlinePreviewMime(file.fileName);
  const base = `/api/task-contributions/${file.id}`;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <FileKindIcon fileName={file.fileName} />
      <div className="min-w-0 flex-1">
        <a
          href={viewable ? `${base}/view` : `${base}/download`}
          target={viewable ? "_blank" : undefined}
          rel={viewable ? "noopener" : undefined}
          data-file-name={file.fileName}
          className="block truncate text-[0.9375rem] font-medium text-[var(--ink)] hover:text-[var(--tint)]"
          title={file.fileName}
        >
          {file.fileName}
        </a>
        <p className="mt-0.5 truncate t-small text-[var(--ink-3)]">
          {[fileTypeLabel(file.fileName), humanSize(file.fileSize)].filter(Boolean).join(", ")}
        </p>
      </div>
      {viewable && (
        <a href={`${base}/view`} target="_blank" rel="noopener" data-file-name={file.fileName} aria-label={t("tasks.attachments.view")} title={t("tasks.attachments.view")} className={iconButton}>
          <Eye className="size-[18px]" />
        </a>
      )}
      <a href={`${base}/download`} aria-label={t("common.download")} title={t("common.download")} className={iconButton}>
        <Download className="size-[18px]" />
      </a>
    </div>
  );
}

/**
 * Sharhda belgilangan xodim uçun: kim va nima uçun belgilagani, faylni öşa kişiga yuboriş
 * va yuborilgan fayllarning holati.
 */
export function HelpRequestCard({
  taskId,
  requests,
  sent,
  maxBytes,
  taskClosed,
}: {
  taskId: string;
  requests: HelpRequestView[];
  sent: HelpFileView[];
  maxBytes: number;
  taskClosed: boolean;
}) {
  const t = useTranslations("tasks.help");
  // Belgilangan sharh öçirilgan bölsa ham, unga yuborilgan fayllar körinib turadi.
  const orphanSent = sent.filter((s) => !requests.some((r) => r.requesterId === s.toUserId));
  return (
    <Card>
      <div className="mb-1 flex items-center gap-2">
        <Handshake className="size-5 text-[var(--tint)]" aria-hidden />
        <h3 className="font-[family-name:var(--font-ui)] text-[1.0625rem] font-bold tracking-tight text-[var(--ink)]">{t("requestTitle")}</h3>
      </div>
      <p className="mb-4 t-small text-[var(--ink-3)]">{t("requestHint")}</p>
      <div className="flex flex-col divide-y divide-[var(--line)]">
        {requests.map((r) => (
          <RequestBlock
            key={r.requesterId}
            taskId={taskId}
            request={r}
            sent={sent.filter((s) => s.toUserId === r.requesterId)}
            maxBytes={maxBytes}
            taskClosed={taskClosed}
          />
        ))}
        {orphanSent.length > 0 && (
          <div className="py-4 first:pt-0 last:pb-0">
            <SentList items={orphanSent} />
          </div>
        )}
      </div>
    </Card>
  );
}

function RequestBlock({
  taskId,
  request,
  sent,
  maxBytes,
  taskClosed,
}: {
  taskId: string;
  request: HelpRequestView;
  sent: HelpFileView[];
  maxBytes: number;
  taskClosed: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const showError = useErrorToast();
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const name = shortName(request.requesterName);

  function pick(files: File[]) {
    const f = files[0];
    if (!f) return;
    if (isBlockedUpload(f.name)) return showError("ext_forbidden");
    if (f.size === 0) return showError("file_empty");
    if (f.size > maxBytes) return toast.error(t("projects.stageDocs.tooLarge", { max: humanSize(maxBytes) }));
    setFile(f);
  }

  function send() {
    if (!file) return;
    start(async () => {
      try {
        const r = await sendContribution({ taskId, toUserId: request.requesterId, note: note.trim() || null }, file);
        if (!r.ok) return showError(r.error);
        toast.success(t("tasks.help.sent", { name }));
        setFile(null);
        setNote("");
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-start gap-3">
        <UserAvatar name={request.requesterName} avatarUrl={request.requesterAvatarUrl} size="sm" clickable={false} />
        <div className="min-w-0 flex-1">
          <p className="text-[0.9375rem] text-[var(--ink)]">
            <span className="font-semibold">{name}</span> {t("tasks.help.mentionedYou")}
          </p>
          <p className="t-micro tabular-nums text-[var(--ink-3)]">{formatDateTime(request.createdAt, locale)}</p>
          <blockquote className="mt-2 line-clamp-4 whitespace-pre-wrap break-words rounded-[var(--radius-m)] bg-[var(--surface-2)] px-3 py-2 t-small text-[var(--ink-2)]">
            {request.content}
          </blockquote>
        </div>
      </div>

      {!taskClosed && (
        <div className="flex min-w-0 flex-col gap-2.5 sm:pl-[52px]">
          {file ? (
            <div className="flex min-w-0 items-center gap-3 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
              <FileKindIcon fileName={file.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--ink)]" title={file.name}>
                  {file.name}
                </p>
                <p className="t-small text-[var(--ink-3)]">{humanSize(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => setFile(null)}
                disabled={pending}
                aria-label={t("tasks.attachments.remove")}
                title={t("tasks.attachments.remove")}
                className={`${iconButton} hover:text-[var(--danger)]`}
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <AttachmentDropzone onFiles={pick} maxBytes={maxBytes} multiple={false} title={t("tasks.help.pickFile")} disabled={pending} />
          )}
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            rows={2}
            placeholder={t("tasks.help.notePlaceholder")}
            disabled={pending}
            aria-label={t("tasks.help.notePlaceholder")}
          />
          <div className="flex justify-end">
            <Button type="button" onClick={send} disabled={!file || pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              {t("tasks.help.send")}
            </Button>
          </div>
        </div>
      )}

      {sent.length > 0 && (
        <div className="sm:pl-[52px]">
          <SentList items={sent} />
        </div>
      )}
    </div>
  );
}

/** Yuborilgan fayllar: holati; körib çiqilmaganini qaytarib oliş mumkin. */
function SentList({ items }: { items: HelpFileView[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const confirm = useConfirm();
  const showError = useErrorToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();

  async function withdraw(item: HelpFileView) {
    if (!(await confirm({ description: t("tasks.help.withdrawConfirm", { name: item.fileName }), tone: "danger" }))) return;
    setBusy(item.id);
    start(async () => {
      try {
        const r = await withdrawContribution(item.id);
        if (!r.ok) return showError(r.error);
        router.refresh();
      } finally {
        setBusy(null);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="t-micro font-semibold uppercase tracking-wide text-[var(--ink-3)]">{t("tasks.help.sentTitle")}</p>
      <ul className="flex flex-col gap-2">
        {items.map((s) => (
          <li key={s.id} className="flex min-w-0 flex-col gap-2 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
            <FileLine file={s} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Status tone={s.usedAsResponseAt ? "success" : STATUS_TONE[s.status]}>
                {s.usedAsResponseAt ? t("tasks.help.status.used") : t(`tasks.help.status.${s.status}`)}
              </Status>
              <span className="t-micro tabular-nums text-[var(--ink-3)]">
                {shortName(s.toName)}, {formatDateTime(s.createdAt, locale)}
              </span>
              {s.status === "pending" && (
                <Button type="button" variant="ghost" size="sm" className="ml-auto" disabled={busy === s.id} onClick={() => withdraw(s)}>
                  {t("tasks.help.withdraw")}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Belgilagan kişi uçun: unga yuborilgan yordam fayllari. Tasdiqlaş/rad etiş; tasdiqlangan
 * faylni yuklab oliş yoki öz nomidan javob sifatida yuboriş (ijroçi bölsa).
 */
export function IncomingHelpCard({ items, canRespond }: { items: HelpFileView[]; canRespond: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const showError = useErrorToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const [respondTo, setRespondTo] = useState<HelpFileView | null>(null);

  function decide(item: HelpFileView, decision: "approved" | "rejected") {
    setBusy(item.id);
    start(async () => {
      try {
        const r = await decideContribution(item.id, decision);
        if (!r.ok) return showError(r.error);
        toast.success(decision === "approved" ? t("tasks.help.approved") : t("tasks.help.rejected"));
        router.refresh();
      } finally {
        setBusy(null);
      }
    });
  }

  return (
    <Card>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <div className="flex items-center gap-2">
          <Handshake className="size-5 text-[var(--tint)]" aria-hidden />
          <h3 className="font-[family-name:var(--font-ui)] text-[1.0625rem] font-bold tracking-tight text-[var(--ink)]">{t("tasks.help.incomingTitle")}</h3>
        </div>
        <span className="t-small tabular-nums text-[var(--ink-3)]">{items.length}</span>
      </div>
      <ul className="flex flex-col divide-y divide-[var(--line)]">
        {items.map((item) => {
          const used = !!item.usedAsResponseAt;
          return (
            <li key={item.id} className="flex min-w-0 flex-col gap-3 py-4 first:pt-0 last:pb-0">
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar name={item.fromName} avatarUrl={item.fromAvatarUrl} size="sm" clickable={false} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.9375rem] font-semibold text-[var(--ink)]">{shortName(item.fromName)}</p>
                  <p className="t-micro tabular-nums text-[var(--ink-3)]">{formatDateTime(item.createdAt, locale)}</p>
                </div>
                <Status tone={used ? "success" : STATUS_TONE[item.status]}>
                  {used ? t("tasks.help.status.used") : t(`tasks.help.status.${item.status}`)}
                </Status>
              </div>
              {item.note && <p className="whitespace-pre-wrap break-words t-small text-[var(--ink-2)] sm:pl-[52px]">{item.note}</p>}
              <div className="sm:pl-[52px]">
                <FileLine file={item} />
              </div>
              {item.status === "pending" && (
                <div className="flex flex-wrap gap-2 sm:pl-[52px]">
                  <Button type="button" size="sm" disabled={busy === item.id} onClick={() => decide(item, "approved")}>
                    <Check className="size-4" /> {t("tasks.help.approve")}
                  </Button>
                  <Button type="button" size="sm" variant="outline" disabled={busy === item.id} onClick={() => decide(item, "rejected")}>
                    <X className="size-4" /> {t("tasks.help.reject")}
                  </Button>
                </div>
              )}
              {item.status === "approved" && (
                <div className="flex flex-wrap gap-2 sm:pl-[52px]">
                  <Button asChild size="sm" variant="outline">
                    <a href={`/api/task-contributions/${item.id}/download`}>
                      <Download className="size-4" /> {t("common.download")}
                    </a>
                  </Button>
                  {canRespond && !used && (
                    <Button type="button" size="sm" onClick={() => setRespondTo(item)}>
                      <Send className="size-4" /> {t("tasks.help.useAsResponse")}
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <UseAsResponseDialog item={respondTo} onClose={() => setRespondTo(null)} />
    </Card>
  );
}

function UseAsResponseDialog({ item, onClose }: { item: HelpFileView | null; onClose: () => void }) {
  const t = useTranslations();
  const router = useRouter();
  const showError = useErrorToast();
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const [openedFor, setOpenedFor] = useState<string | null>(null);

  // Har bir fayl uçun matn yangidan: izoh bölsa öşa, aks holda standart ibora.
  if (item && openedFor !== item.id) {
    setOpenedFor(item.id);
    setText(item.note?.trim() || t("tasks.help.defaultResponse"));
  }

  function submit() {
    if (!item || !text.trim()) return;
    start(async () => {
      try {
        const r = await respondWithContribution({ id: item.id, responseText: text.trim() });
        if (!r.ok) return showError(r.error);
        toast.success(t("tasks.response.submitted"), { description: t("tasks.response.submittedDescription") });
        onClose();
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <Dialog
      open={!!item}
      onOpenChange={(open) => {
        if (!open) {
          setOpenedFor(null);
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="pr-10">
          <DialogTitle>{t("tasks.help.useAsResponse")}</DialogTitle>
          <DialogDescription>{t("tasks.help.useAsResponseHint", { name: item ? item.fileName : "" })}</DialogDescription>
        </DialogHeader>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={5000} aria-label={t("tasks.help.responseText")} />
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
            {t("common.cancel")}
          </Button>
          <Button type="button" onClick={submit} disabled={pending || !text.trim()}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            {t("tasks.help.sendResponse")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
