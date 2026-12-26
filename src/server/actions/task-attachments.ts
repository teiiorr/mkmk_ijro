"use server";
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { taskAttachments } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { logActivity } from "@/lib/audit";
import { deleteFileByUrl } from "@/lib/upload";
import { type ActionResult } from "@/lib/action-result";
import { isWordFile, urlFileName, wordOpenUri } from "@/lib/internal-docs/logic";
import { createWordToken } from "@/lib/internal-docs/word-token";
import { requestOrigin } from "@/lib/request-origin";
import { canDeleteTaskAttachment, canViewTaskAttachments } from "@/lib/tasks/attachments";
import { getTaskAttachment } from "@/server/queries/task-attachments";
import { isOwner } from "@/lib/permissions/owner";
import { isTaskSupervisor } from "@/lib/permissions/task-supervisors";
import { canViewTask } from "@/server/queries/task-access";

/** Hujjatni öçiradi: yuklagan xodim, topşiriq bergan xodim, rahbariyat, nazoratçi yoki tizim egasi. */
export async function removeTaskAttachment(id: string): Promise<ActionResult> {
  const me = await requireUser();
  const found = await getTaskAttachment(id);
  if (!found) return { ok: false, error: "not_found" };
  const { attachment, task } = found;
  const viewer = { id: me.id, position: me.position, owner: isOwner(me.email), supervisor: await isTaskSupervisor(me) };
  if (!canDeleteTaskAttachment(viewer, task, attachment.uploadedByUserId)) return { ok: false, error: "forbidden" };

  await db.delete(taskAttachments).where(eq(taskAttachments.id, id));
  // Fishkali fayl öçsa, raqami topşiriqda band qoladi: shu topşiriqqa keyingi xat uni qayta oladi
  // (xat almaştirildi). Lekin topşiriqda boşqa xat hali bor bölsa, bu fayl almaştiriş emas
  // (masalan ilovaga xato qöyilgan fishka): yozuv öçiriladi, raqam umumiy navbatga qaytadi.
  await db.execute(sql`
    delete from task_resolutions r
    where r.task_id = ${attachment.taskId} and r.attachment_id is null
      and exists (select 1 from task_resolutions x where x.task_id = ${attachment.taskId} and x.attachment_id is not null)
  `);
  await deleteFileByUrl(attachment.fileUrl);
  await logActivity({
    userId: me.id,
    action: "task.attachment_removed",
    entityType: "task",
    entityId: attachment.taskId,
    oldValue: { attachmentId: id, fileName: attachment.fileName },
  });
  revalidatePath(`/tasks/${attachment.taskId}`);
  revalidatePath(`/contractor/tasks/${attachment.taskId}`);
  return { ok: true };
}

/**
 * "Wordda oçiş": Office URI (ms-word:ofv|u|…) qaytaradi. Word faylni kukisiz yuklagani uçun
 * manzil qisqa muddatli, faqat şu hujjatga boğlangan imzolangan token bilan beriladi.
 */
export async function getTaskAttachmentWordLink(id: string): Promise<ActionResult<{ url: string }>> {
  const me = await requireUser();
  const found = await getTaskAttachment(id);
  if (!found) return { ok: false, error: "not_found" };
  const allowed = me.position === "kontragent" ? canViewTaskAttachments(me, found.task) : await canViewTask(me, found.attachment.taskId);
  if (!allowed) return { ok: false, error: "forbidden" };
  const { attachment } = found;
  if (!isWordFile(attachment.fileName)) return { ok: false, error: "invalid" };
  const secret = process.env.AUTH_SECRET ?? "";
  if (!secret) return { ok: false, error: "invalid" };

  const origin = await requestOrigin();
  if (!origin) return { ok: false, error: "invalid" };
  const token = createWordToken(attachment.id, secret, undefined, "task-attachment-word");
  const fileUrl = `${origin}/api/task-attachments/${attachment.id}/word/${token}/${urlFileName(attachment.fileName)}`;
  return { ok: true, url: wordOpenUri(fileUrl) };
}
