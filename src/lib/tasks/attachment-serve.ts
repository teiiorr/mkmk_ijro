import "server-only";
import { auth } from "@/lib/auth";
import { statFileForDownload } from "@/lib/upload";
import { canViewTaskAttachments, parseTaskAttachmentUrl, taskAttachmentDir } from "@/lib/tasks/attachments";
import { getTaskAttachment } from "@/server/queries/task-attachments";
import { canViewTask } from "@/server/queries/task-access";

/** Hujjatning `fileUrl` manzilidan diskdagi faylni topadi (yöl taşqariga çiqa olmaydi). */
export async function locateTaskAttachmentFile(fileUrl: string): Promise<{ path: string; size: number } | null> {
  const parsed = parseTaskAttachmentUrl(fileUrl);
  if (!parsed) return null;
  return statFileForDownload(taskAttachmentDir(parsed.taskId), parsed.fileName);
}

type Loaded = NonNullable<Awaited<ReturnType<typeof getTaskAttachment>>>;

/**
 * Sessiya böyiça hujjatni oçiş huquqini tekşiradi va diskdagi faylni topadi.
 * Içki xodim: topşiriqni köra oladigan bölsa (canViewTask). Studiya: faqat öziga tayinlangani.
 */
export async function loadAttachmentForViewer(
  id: string,
): Promise<{ status: 401 | 403 | 404 } | ({ status: 200; file: { path: string; size: number } } & Loaded)> {
  const session = await auth();
  if (!session?.user?.id) return { status: 401 };
  const found = await getTaskAttachment(id);
  if (!found) return { status: 404 };
  const viewer = { id: session.user.id, email: session.user.email ?? "", position: session.user.position, departmentId: session.user.departmentId ?? null };
  const allowed =
    viewer.position === "kontragent"
      ? canViewTaskAttachments(viewer, found.task)
      : await canViewTask(viewer, found.attachment.taskId);
  if (!allowed) return { status: 403 };
  const file = await locateTaskAttachmentFile(found.attachment.fileUrl);
  if (!file) return { status: 404 };
  return { status: 200, file, ...found };
}
