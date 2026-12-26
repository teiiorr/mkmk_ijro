"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconFiles, IconFileTypeDocx, IconTrash } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { FileRow } from "@/components/files/file-list";
import { FileMenu } from "@/components/files/file-menu";
import { Card } from "@/components/ui-biib/Card";
import { Section } from "@/components/ui-biib/Section";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { AttachmentDropzone, QueuedFileList, useAttachmentQueue } from "@/components/tasks/attachment-queue";
import { formatDate } from "@/lib/dates";
import { shortName } from "@/lib/names";
import { fileTypeLabel, hasThumbnail, humanSize, inlinePreviewMime } from "@/lib/files/file-kind";
import { isWordFile } from "@/lib/internal-docs/logic";
import { MAX_TASK_ATTACHMENTS, canDeleteTaskAttachment, type AttachmentViewer } from "@/lib/tasks/attachments";
import { getTaskAttachmentWordLink, removeTaskAttachment } from "@/server/actions/task-attachments";

export type TaskAttachmentView = {
  id: string;
  fileUrl: string;
  fileName: string;
  fileSize: number | null;
  uploadedAt: Date | string;
  uploadedByUserId: string | null;
  uploaderName: string | null;
};

/** Miniatyura faqat kiçik rasmlar uçun: katta skan serverda butunlay xotiraga öqiladi. */
const THUMB_MAX_BYTES = 8 * 1024 * 1024;

/**
 * Topşiriq hujjatlari: qatorni bossa oçiladi (PDF va rasm brauzerda, qolgani yuklab olinadi), qolgan amallar
 * qator oxiridagi menyuda. Qöşiş huquqi borlarga pastda fayl taşlaş maydoni.
 */
export function TaskAttachments({
  taskId,
  items,
  canAdd,
  viewer,
  maxBytes,
}: {
  taskId: string;
  items: TaskAttachmentView[];
  canAdd: boolean;
  viewer: AttachmentViewer;
  maxBytes: number;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const confirm = useConfirm();
  // Qaysi qatorda amal ketyapti: spinner aynan öşa qatorda aylanadi.
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const queue = useAttachmentQueue({ maxBytes, alreadyAttached: items.length });
  const full = items.length >= MAX_TASK_ATTACHMENTS;

  // Taşlangan fayllar darhol yuklanadi: alohida «Yuklaş» tugmasi şart emas.
  async function addFiles(files: File[]) {
    const accepted = queue.add(files);
    if (!accepted.length) return;
    const res = await queue.uploadAll(taskId, accepted);
    if (res.uploaded) {
      toast.success(t("tasks.attachments.uploaded", { count: res.uploaded }));
      // Bitta ötişda: yangi röyxat kelganda navbatdagi «tayyor» qatorlar bilan birga almaşadi (miltillamaydi).
      start(() => {
        queue.clearDone();
        router.refresh();
      });
    }
  }

  function openInWord(id: string) {
    setBusyId(id);
    start(async () => {
      try {
        const r = await getTaskAttachmentWordLink(id);
        if (!r.ok) {
          toast.error(t("tasks.attachments.wordOpenError"));
          return;
        }
        // Office URI: brauzer Word'ni işga tuşiradi, Word faylni imzolangan manzildan özi oladi.
        window.location.href = r.url;
      } catch {
        toast.error(t("tasks.attachments.wordOpenError"));
      } finally {
        setBusyId(null);
      }
    });
  }

  async function remove(a: TaskAttachmentView) {
    if (!(await confirm({ title: t("projects.stageDocs.deleteConfirm", { name: a.fileName }), confirmLabel: t("common.delete"), tone: "danger" }))) return;
    setBusyId(a.id);
    start(async () => {
      try {
        const r = await removeTaskAttachment(a.id);
        if (!r.ok) {
          toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(t("tasks.attachments.deleted"));
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      } finally {
        setBusyId(null);
      }
    });
  }

  return (
    <Section title={t("tasks.attachments.title")} meta={items.length || undefined}>
      <Card className="flex flex-col gap-4">
        {items.length === 0 && !canAdd && <EmptyState compact icon={IconFiles} title={t("tasks.attachments.empty")} />}
        {items.length > 0 && (
          <ul className="-my-2 divide-y divide-[var(--line)]">
            {items.map((a) => {
              const viewable = !!inlinePreviewMime(a.fileName);
              const downloadHref = `/api/task-attachments/${a.id}/download`;
              const thumb = hasThumbnail(a.fileName) && (a.fileSize ?? Infinity) <= THUMB_MAX_BYTES;
              return (
                <FileRow
                  key={a.id}
                  href={viewable ? `/api/task-attachments/${a.id}/view` : downloadHref}
                  newTab={viewable}
                  name={a.fileName}
                  thumbUrl={thumb ? `${a.fileUrl}?w=96` : null}
                  sub={[fileTypeLabel(a.fileName), humanSize(a.fileSize), formatDate(a.uploadedAt as Date, locale), a.uploaderName && shortName(a.uploaderName)].filter(Boolean).join(", ")}
                >
                  <FileMenu
                    name={a.fileName}
                    downloadHref={downloadHref}
                    busy={pending && busyId === a.id}
                    items={[
                      ...(isWordFile(a.fileName) ? [{ label: t("tasks.attachments.openInWord"), icon: IconFileTypeDocx, onSelect: () => openInWord(a.id) }] : []),
                      ...(canDeleteTaskAttachment(viewer, a.uploadedByUserId) ? [{ label: t("common.delete"), icon: IconTrash, danger: true, onSelect: () => void remove(a) }] : []),
                    ]}
                  />
                </FileRow>
              );
            })}
          </ul>
        )}
        {canAdd && !full && (
          <div className="flex min-w-0 flex-col gap-2.5">
            <QueuedFileList items={queue.items} onRemove={queue.busy ? undefined : queue.remove} />
            <AttachmentDropzone onFiles={addFiles} maxBytes={maxBytes} disabled={queue.busy} compact={items.length > 0} />
          </div>
        )}
        {canAdd && full && <p className="t-small text-[var(--ink-3)]">{t("tasks.attachments.tooMany", { max: MAX_TASK_ATTACHMENTS })}</p>}
      </Card>
    </Section>
  );
}
