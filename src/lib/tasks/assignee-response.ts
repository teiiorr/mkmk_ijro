import "server-only";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { taskAssignees, tasks } from "@/lib/db/schema";
import { logActivity } from "@/lib/audit";
import { notify } from "@/lib/notifications";

/**
 * Ijroçining javobini saqlaş: oddiy javob ham, yordam faylidan "öz nomidan javob" ham şu yerdan
 * ötadi, şunda ikkalasi bir xil işlaydi (holat, tarix, yaratuvçiga xabar).
 * Server-only modul: server action emas, foydalanuvçi id'sini tekşirilgan çaqiruvçi beradi.
 */

/** Javob yozişga ruxsat: ijroçi bölişi va topşiriq yopilmagan bölişi kerak. */
export async function responseBlocker(
  taskId: string,
  userId: string,
): Promise<"not_an_assignee" | "task_completed" | "already_decided" | null> {
  const [a] = await db
    .select({ status: taskAssignees.status })
    .from(taskAssignees)
    .where(and(eq(taskAssignees.taskId, taskId), eq(taskAssignees.userId, userId)))
    .limit(1);
  if (!a) return "not_an_assignee";
  // Qabul qilingan javob özgarmaydi: tahrirlaş va qaytarib oliş faqat tekşiruv tugaguncha.
  if (a.status === "completed") return "already_decided";
  // Topşiriq boşqa ijroçi bajargani uçun yopilgan bölsa, kech kelgan javob uni qayta oçmasin.
  const [parent] = await db.select({ status: tasks.status }).from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (parent?.status === "completed") return "task_completed";
  return null;
}

export async function saveAssigneeResponse(opts: {
  taskId: string;
  userId: string;
  text: string;
  /** undefined: avvalgi fayl qoladi (javobni tahrirlaşda yangi fayl tanlanmagan). */
  file: { url: string; name: string } | null | undefined;
  /** Tarixda: javob yordam faylidan yuborilgan bölsa, öşa yozuv. */
  contributionId?: string;
}): Promise<void> {
  await db
    .update(taskAssignees)
    .set({
      responseText: opts.text,
      ...(opts.file === undefined ? {} : { responseFileUrl: opts.file?.url ?? null, responseFileName: opts.file?.name ?? null }),
      responseSubmittedAt: new Date(),
      status: "under_review",
      updatedAt: new Date(),
    })
    .where(and(eq(taskAssignees.taskId, opts.taskId), eq(taskAssignees.userId, opts.userId)));

  // Alohida "Tekşiruvga yuboriş" bosqiçini ötkazib yuboramiz: ota topşiriq
  // birinçi javob kelişi bilanoq under_review holatiga ötadi, şunda yaratuvçi uni
  // heç kim Holat paneliga tegmasdan öz kiruv qutisida köradi.
  await db.update(tasks).set({ status: "under_review", updatedAt: new Date() }).where(eq(tasks.id, opts.taskId));

  await logActivity({
    userId: opts.userId,
    action: "task.response_submitted",
    entityType: "task",
    entityId: opts.taskId,
    newValue: opts.contributionId ? { fromContribution: opts.contributionId } : undefined,
  });

  // Yaratuvçiga xabar beramiz
  const [t] = await db
    .select({ title: tasks.title, createdBy: tasks.createdByUserId })
    .from(tasks)
    .where(eq(tasks.id, opts.taskId))
    .limit(1);
  if (t) {
    await notify({
      userIds: [t.createdBy],
      type: "task.response_submitted",
      title: `Javob kiritildi: ${t.title}`,
      message: opts.text.slice(0, 280),
      link: `/tasks/${opts.taskId}`,
      entityType: "task",
      entityId: opts.taskId,
    });
  }
  revalidatePath(`/tasks/${opts.taskId}`);
}
