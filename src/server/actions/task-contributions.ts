"use server";
import { revalidatePath } from "next/cache";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { taskComments, taskContributions, tasks } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { logActivity } from "@/lib/audit";
import { notify } from "@/lib/notifications";
import { deleteFileByUrl, isForbiddenExt, MAX_UPLOAD_BYTES, statFileForDownload, storeFile, storeStream } from "@/lib/upload";
import { fileStream } from "@/lib/internal-docs/serve";
import { downloadMime } from "@/lib/files/file-kind";
import { err, ok, type ActionResult } from "@/lib/action-result";
import { responseBlocker, saveAssigneeResponse } from "@/lib/tasks/assignee-response";
import { pdfConvertible, toPdfIfPossible } from "@/lib/files/to-pdf";
import { readFile } from "node:fs/promises";
import { getContribution } from "@/server/queries/task-contributions";

/**
 * Sharhda belgilangan xodimning yordam fayllari. Oqim:
 * 1) A sharhda B ni belgilaydi → B topşiriqni köradi (canViewTask);
 * 2) B faylni A ga yuboradi (sendContribution);
 * 3) A tasdiqlaydi yoki rad etadi (decideContribution);
 * 4) tasdiqlangan faylni A yuklab oladi yoki öz nomidan javob qiladi (respondWithContribution).
 * Faylni faqat B va A köradi (/api/task-contributions/[id]).
 */

const sendSchema = z.object({
  taskId: z.string().uuid(),
  toUserId: z.string().uuid(),
  note: z.string().trim().max(2000).nullable().optional(),
});

export async function sendContribution(input: z.infer<typeof sendSchema>, file: File): Promise<ActionResult> {
  const me = await requireUser();
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return err("invalid");
  const { taskId, toUserId } = parsed.data;
  if (me.position === "kontragent" || toUserId === me.id) return err("forbidden");
  if (!file || file.size === 0) return err("file_empty");
  if (file.size > MAX_UPLOAD_BYTES) return err("file_too_large");
  if (isForbiddenExt(file.name)) return err("ext_forbidden");

  // Faqat belgilagan kişiga yuboriladi: A ning öçirilmagan sharhida B (men) belgilangan bölişi şart.
  const [request] = await db
    .select({ id: taskComments.id })
    .from(taskComments)
    .where(
      and(
        eq(taskComments.taskId, taskId),
        eq(taskComments.userId, toUserId),
        isNull(taskComments.deletedAt),
        sql`${me.id}::uuid = any(${taskComments.mentions})`,
      ),
    )
    .orderBy(desc(taskComments.createdAt))
    .limit(1);
  if (!request) return err("forbidden");

  const [task] = await db.select({ title: tasks.title, status: tasks.status }).from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!task) return err("not_found");
  if (task.status === "completed") return err("task_completed");

  const stored = await storeFile(file, `task-contributions/${taskId}`);
  let id: string | undefined;
  try {
    const [row] = await db
      .insert(taskContributions)
      .values({
        taskId,
        commentId: request.id,
        fromUserId: me.id,
        toUserId,
        note: parsed.data.note || null,
        fileUrl: stored.url,
        fileName: stored.originalName.slice(0, 255),
        fileSize: stored.size,
      })
      .returning({ id: taskContributions.id });
    id = row?.id;
  } catch {
    // Yozuv saqlanmasa, diskda egasiz fayl qolmasin.
    await deleteFileByUrl(stored.url);
    return err("upload_failed");
  }

  await logActivity({ userId: me.id, action: "task.contribution_sent", entityType: "task", entityId: taskId, newValue: { contributionId: id, toUserId } });
  await notify({
    userIds: [toUserId],
    type: "task.contribution_sent",
    title: `Yordam fayli: ${task.title}`,
    message: `${me.fullName}: ${parsed.data.note || stored.originalName}`.slice(0, 280),
    link: `/tasks/${taskId}`,
    entityType: "task",
    entityId: taskId,
  });
  revalidatePath(`/tasks/${taskId}`);
  return ok();
}

/** Yuboruvçi hali körib çiqilmagan faylini qaytarib oladi (fayl ham öçadi). */
export async function withdrawContribution(id: string): Promise<ActionResult> {
  const me = await requireUser();
  const c = await getContribution(id);
  if (!c) return err("not_found");
  if (c.fromUserId !== me.id) return err("forbidden");
  if (c.status !== "pending") return err("invalid");
  await db.delete(taskContributions).where(eq(taskContributions.id, c.id));
  await deleteFileByUrl(c.fileUrl);
  await logActivity({ userId: me.id, action: "task.contribution_withdrawn", entityType: "task", entityId: c.taskId, newValue: { contributionId: c.id } });
  revalidatePath(`/tasks/${c.taskId}`);
  return ok();
}

/** Qabul qiluvçi (belgilagan kişi) faylni tasdiqlaydi yoki rad etadi. */
export async function decideContribution(id: string, decision: "approved" | "rejected"): Promise<ActionResult> {
  const me = await requireUser();
  if (decision !== "approved" && decision !== "rejected") return err("invalid");
  const c = await getContribution(id);
  if (!c) return err("not_found");
  if (c.toUserId !== me.id) return err("forbidden");
  if (c.status !== "pending") return err("invalid");

  await db.update(taskContributions).set({ status: decision, decidedAt: new Date() }).where(eq(taskContributions.id, c.id));
  await logActivity({ userId: me.id, action: `task.contribution_${decision}`, entityType: "task", entityId: c.taskId, newValue: { contributionId: c.id } });

  const [task] = await db.select({ title: tasks.title }).from(tasks).where(eq(tasks.id, c.taskId)).limit(1);
  await notify({
    userIds: [c.fromUserId],
    type: `task.contribution_${decision}`,
    title: `${decision === "approved" ? "Fayl tasdiqlandi" : "Fayl rad etildi"}: ${task?.title ?? ""}`.slice(0, 255),
    message: `${me.fullName}: ${c.fileName}`.slice(0, 280),
    link: `/tasks/${c.taskId}`,
    entityType: "task",
    entityId: c.taskId,
  });
  revalidatePath(`/tasks/${c.taskId}`);
  return ok();
}

const useSchema = z.object({ id: z.string().uuid(), responseText: z.string().trim().min(1).max(5000) });

/**
 * Tasdiqlangan yordam faylini öz nomidan javob sifatida yuboradi: fayl javoblar papkasiga
 * nusxalanadi (yordam fayli yuboruvçi bilan qoladi), javob oddiy javob kabi saqlanadi.
 */
export async function respondWithContribution(input: z.infer<typeof useSchema>): Promise<ActionResult> {
  const me = await requireUser();
  const parsed = useSchema.safeParse(input);
  if (!parsed.success) return err("invalid");
  const c = await getContribution(parsed.data.id);
  if (!c) return err("not_found");
  if (c.toUserId !== me.id) return err("forbidden");
  if (c.status !== "approved") return err("invalid");

  const blocker = await responseBlocker(c.taskId, me.id);
  if (blocker) return err(blocker);

  const name = c.fileUrl.split("/").pop() ?? "";
  const source = await statFileForDownload(`task-contributions/${c.taskId}`, name);
  if (!source) return err("not_found");
  // Javobga aylanayotgan rasm yoki ofis fayli PDF bölib nusxalanadi; qolganlari oqim bilan, asl holida.
  const copy = pdfConvertible(c.fileName)
    ? await storeFile(await toPdfIfPossible(new File([await readFile(source.path)], c.fileName)), `task-responses/${c.taskId}`)
    : await storeStream(fileStream(source.path), {
        fileName: c.fileName,
        subdir: `task-responses/${c.taskId}`,
        mimeType: downloadMime(c.fileName),
        declaredSize: source.size,
      });

  await saveAssigneeResponse({
    taskId: c.taskId,
    userId: me.id,
    text: parsed.data.responseText,
    file: { url: copy.url, name: copy.originalName },
    contributionId: c.id,
  });
  await db.update(taskContributions).set({ usedAsResponseAt: new Date() }).where(eq(taskContributions.id, c.id));
  return ok();
}
