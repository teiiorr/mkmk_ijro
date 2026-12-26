import "server-only";
import { cache } from "react";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, projectStages, projectTypes, stagePayments } from "@/lib/db/schema";
import { derivedStatus, type DerivedStatus } from "@/lib/projects/progress";

/** Oʻchirilgan (arxivlangan) loyiha hisoblarga ham, roʻyxatlarga ham kirmaydi. */
export const LIVE_PROJECT = isNull(projects.deletedAt);

/** "Joriy holat" taxtasi: loyihalar, oxirgi yangilangani yuqorida. */
export async function getProjectStatusRows() {
  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      currentStatus: projects.currentStatus,
      progressPercentage: projects.progressPercentage,
      statusOverride: projects.statusOverride,
    })
    .from(projects)
    .where(LIVE_PROJECT)
    .orderBy(desc(projects.updatedAt));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    currentStatus: r.currentStatus,
    status: derivedStatus(r.progressPercentage, r.statusOverride),
  }));
}

export async function getProjectsActiveCount(): Promise<number> {
  const rows = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(projects)
    .where(and(LIVE_PROJECT, sql`${projects.status} not in ('completed','cancelled')`));
  return Number(rows[0]?.c ?? 0);
}

/** Hosilaviy holat böyiça loyihalar soni (jarayoni + "töxtatib turiş" holati) — halqa diagrammani ta'minlaydi. */
// Soʻrov ichida keşlanadi (React cache): argumentsiz, shaxsga bogʻliq boʻlmagan
// org-aggregat — barcha loyihalar boʻylab skan. Bitta renderda bir necha joy soʻrasa
// ham DB faqat bir marta uriladi; keşlash doim xavfsiz (foydalanuvchi konteksti yoʻq).
export const getProjectStatusBreakdown = cache(async () => {
  const rows = await db
    .select({ progressPercentage: projects.progressPercentage, statusOverride: projects.statusOverride })
    .from(projects)
    .where(LIVE_PROJECT);
  const out: Record<DerivedStatus, number> = { not_started: 0, in_progress: 0, completed: 0, on_hold: 0 };
  for (const r of rows) out[derivedStatus(r.progressPercentage, r.statusOverride)] += 1;
  return out;
});

export type OverdueStage = { id: string; name: string; projectName: string; href: string; daysOverdue: number };

/** Muddati oʻtgan, hali yopilmagan bosqichlar: rahbar bosh sahifada darhol koʻradi. Toshkent kuni boʻyicha. */
export async function getOverdueStages(limit = 8): Promise<OverdueStage[]> {
  const rows = await db
    .select({
      id: projectStages.id,
      name: projectStages.name,
      projectId: projects.id,
      projectName: projects.name,
      days: sql<number>`((now() at time zone 'Asia/Tashkent')::date - ${projectStages.plannedDeadline})::int`,
    })
    .from(projectStages)
    .innerJoin(projects, eq(projects.id, projectStages.projectId))
    .where(
      and(
        LIVE_PROJECT,
        eq(projectStages.status, "active"),
        sql`${projectStages.plannedDeadline} is not null and ${projectStages.plannedDeadline} < (now() at time zone 'Asia/Tashkent')::date`,
      ),
    )
    .orderBy(asc(projectStages.plannedDeadline))
    .limit(limit);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    projectName: r.projectName,
    href: `/projects/${r.projectId}/stages/${r.id}`,
    daysOverdue: Math.max(0, Number(r.days)),
  }));
}

/** Işlab çiqariş turi böyiça loyihalar soni — gorizontal ustunni ta'minlaydi. */
export async function getProjectTypeBreakdown(locale: string) {
  const rows = await db
    .select({
      id: projectTypes.id,
      uz: projectTypes.nameUzLatn,
      cy: projectTypes.nameUzCyrl,
      ru: projectTypes.nameRu,
      order: projectTypes.orderIndex,
      c: sql<number>`count(${projects.id})::int`,
    })
    .from(projectTypes)
    .leftJoin(projects, and(eq(projects.projectTypeId, projectTypes.id), LIVE_PROJECT))
    .groupBy(projectTypes.id, projectTypes.nameUzLatn, projectTypes.nameUzCyrl, projectTypes.nameRu, projectTypes.orderIndex)
    .orderBy(desc(sql`count(${projects.id})`));
  return rows
    .map((r) => ({ id: r.id, name: locale === "ru" ? r.ru : locale === "uz-cyrl" ? r.cy : r.uz, count: Number(r.c) }))
    .filter((r) => r.count > 0);
}

/**
 * Hamma loyihalar puli, soʻmda. Kerakli summa loyiha sahifasidagi bilan bir xil hisoblanadi: loyihaning öz
 * summasi, u yozilmagan bölsa bosqiçlar rejasi. Sörov içida keşlanadi (React cache).
 */
export const getProjectPaymentsSummary = cache(async () => {
  const [row] = (await db.execute(sql`
    select
      coalesce(sum(coalesce(p.budget, st.planned)), 0)::text as needed,
      coalesce(sum(st.paid), 0)::text as paid
    from projects p
    left join (
      select ps.project_id,
        sum(ps.planned_amount) as planned,
        sum((select sum(pay.amount) from stage_payments pay where pay.stage_id = ps.id and pay.status = 'paid' and pay.currency = 'UZS')) as paid
      from project_stages ps
      group by ps.project_id
    ) st on st.project_id = p.id
    where p.deleted_at is null and p.budget_currency = 'UZS'
  `)) as unknown as { needed: string; paid: string }[];
  return { needed: Number(row?.needed ?? 0), paid: Number(row?.paid ?? 0) };
});
