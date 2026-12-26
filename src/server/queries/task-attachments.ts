import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { taskAttachments, tasks, users } from "@/lib/db/schema";
import { isUuid } from "@/lib/tasks/attachments";

export type TaskAttachmentItem = {
  id: string;
  fileUrl: string;
  fileName: string;
  fileSize: number | null;
  uploadedAt: Date;
  uploadedByUserId: string | null;
  uploaderName: string | null;
};

/** Topşiriqni kim bergan (ruxsatlarni tekşiriş uçun). */
export async function getTaskOwner(taskId: string): Promise<{ id: string; createdByUserId: string } | null> {
  if (!isUuid(taskId)) return null;
  const [t] = await db.select({ id: tasks.id, createdByUserId: tasks.createdByUserId }).from(tasks).where(eq(tasks.id, taskId)).limit(1);
  return t ?? null;
}

/** Topşiriq hujjatlari: birinçi qöşilgani yuqorida, yuklagan xodim ismi bilan. */
export async function listTaskAttachments(taskId: string): Promise<TaskAttachmentItem[]> {
  return db
    .select({
      id: taskAttachments.id,
      fileUrl: taskAttachments.fileUrl,
      fileName: taskAttachments.fileName,
      fileSize: taskAttachments.fileSize,
      uploadedAt: taskAttachments.uploadedAt,
      uploadedByUserId: taskAttachments.uploadedByUserId,
      uploaderName: users.fullName,
    })
    .from(taskAttachments)
    .leftJoin(users, eq(users.id, taskAttachments.uploadedByUserId))
    .where(eq(taskAttachments.taskId, taskId))
    .orderBy(asc(taskAttachments.uploadedAt), asc(taskAttachments.id));
}

export async function countTaskAttachments(taskId: string): Promise<number> {
  const [row] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(taskAttachments)
    .where(eq(taskAttachments.taskId, taskId));
  return Number(row?.c ?? 0);
}

/** Bitta hujjat va uning topşiriği (yuklab oliş, Word, öçiriş uçun). */
export async function getTaskAttachment(id: string) {
  if (!isUuid(id)) return null;
  const [attachment] = await db.select().from(taskAttachments).where(eq(taskAttachments.id, id)).limit(1);
  if (!attachment) return null;
  const task = await getTaskOwner(attachment.taskId);
  return task ? { attachment, task } : null;
}
