"use server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { taskAssignees } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { isUuid } from "@/lib/tasks/attachments";

/**
 * Ijroçi topşiriq sahifasini oçdi: birinçi körgan vaqt bir marta yoziladi. Sahifa
 * renderida emas, brauzerda çaqiriladi: havolalarni oldindan yuklaş (prefetch) körilgan deb
 * hisoblanmasin.
 */
export async function markTaskViewed(taskId: string): Promise<void> {
  const me = await requireUser();
  if (!isUuid(taskId)) return;
  await db
    .update(taskAssignees)
    .set({ viewedAt: new Date() })
    .where(and(eq(taskAssignees.taskId, taskId), eq(taskAssignees.userId, me.id), isNull(taskAssignees.viewedAt)));
}
