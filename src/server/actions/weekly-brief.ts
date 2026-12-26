"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { weeklySnapshots } from "@/lib/db/tables/weekly-brief";
import { requireUser } from "@/lib/session";
import { logActivity } from "@/lib/audit";
import { type ActionResult } from "@/lib/action-result";
import { isOwner } from "@/lib/permissions/owner";
import { viewableTasksCond } from "@/server/queries/task-access";
import { getWeeklyDepartmentTasks, type WeeklyDepartmentTasks } from "@/server/queries/weekly-brief";
import { ensureSnapshot } from "@/lib/reports/weekly-snapshot";
import {
  canEditWeeklySummary,
  canViewWeeklyBrief,
  THROUGHPUT_METRICS,
  isIsoDay,
  lastCompletedWeekStart,
  parseWeekParam,
  SUMMARY_MAX_LENGTH,
  weekStartOf,
} from "@/lib/reports/weekly-brief-core";

const summarySchema = z.object({
  weekStart: z
    .string()
    .refine((v) => isIsoDay(v) && weekStartOf(v) === v, "invalid_week"),
  note: z.string().max(SUMMARY_MAX_LENGTH),
});

/**
 * "Hafta xulosasi"ni saqlaydi (direktor, oʻrinbosar yoki platforma egasi).
 * Faqat TUGAGAN haftaga yoziladi: joriy hafta uchun snapshot yaratilsa, dushanba
 * worker'i uni toʻliq koʻrsatkichlar bilan qayta yoza olmas edi (ON CONFLICT DO NOTHING).
 */
export async function saveWeeklySummary(input: { weekStart: string; note: string }): Promise<ActionResult> {
  const me = await requireUser();
  if (!canEditWeeklySummary(me.position, isOwner(me.email))) return { ok: false, error: "forbidden" };
  const parsed = summarySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_week" };
  const { weekStart, note } = parsed.data;
  if (weekStart > lastCompletedWeekStart()) return { ok: false, error: "week_not_finished" };
  // Sahifadagi ?week= bilan bir xil chegaralar (juda eski / maʼnosiz sanalar uchun snapshot yaratilmaydi).
  if (parseWeekParam(weekStart) !== weekStart) return { ok: false, error: "invalid_week" };

  await ensureSnapshot(db, weekStart);
  const text = note.trim();
  const [row] = await db
    .update(weeklySnapshots)
    .set({ summaryNote: text || null, summaryByUserId: me.id, summaryUpdatedAt: new Date() })
    .where(eq(weeklySnapshots.weekStart, weekStart))
    .returning({ id: weeklySnapshots.id });
  if (!row) return { ok: false, error: "not_found" };

  await logActivity({
    userId: me.id,
    action: "report.weekly_summary_set",
    entityType: "weekly_snapshot",
    entityId: row.id,
    newValue: { weekStart },
  });
  revalidatePath("/reports/weekly");
  return { ok: true };
}

const departmentTasksSchema = z.object({
  weekStart: z.string().refine((v) => isIsoDay(v) && weekStartOf(v) === v),
  departmentId: z.string().uuid().nullable(),
  metric: z.enum(THROUGHPUT_METRICS),
});

/**
 * Haftalik brifingdagi "Boʻlimlar kesimida" jadvali: raqam bosilganda shu boʻlim va ustun
 * boʻyicha topshiriqlar roʻyxati. Jadval kabi faqat koʻruvchi ocha oladigan topshiriqlar.
 */
export async function listWeeklyDepartmentTasks(input: {
  weekStart: string;
  departmentId: string | null;
  metric: string;
}): Promise<ActionResult<WeeklyDepartmentTasks>> {
  const me = await requireUser();
  if (!canViewWeeklyBrief(me.position, isOwner(me.email))) return { ok: false, error: "forbidden" };
  const parsed = departmentTasksSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const { weekStart, departmentId, metric } = parsed.data;
  if (parseWeekParam(weekStart) !== weekStart) return { ok: false, error: "invalid" };

  const visible = await viewableTasksCond(me);
  const data = await getWeeklyDepartmentTasks(weekStart, departmentId, metric, visible);
  return { ok: true, ...data };
}
