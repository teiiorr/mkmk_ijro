import "server-only";
import { and, asc, eq, gte, isNotNull, lte, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, projectStages } from "@/lib/db/schema";
import { LIVE_PROJECT } from "@/server/queries/dashboards";

/** Kalendardagi studiya topşiriği: holat rangi uçun kerakli hamma narsa. */
export type CalendarTask = {
  id: string;
  title: string;
  status: string;
  deadline: string;
  /** Toshkent kuni, "YYYY-MM-DD". */
  date: string;
  seen: boolean;
  projectName: string | null;
};

/** Loyiha topşiriladigan kun yoki bosqiç muddati. */
export type CalendarMarker = { key: string; date: string; type: "project" | "stage"; title: string; subtitle: string | null; href: string };

/**
 * Umumiy kalendar: loyihalar va bosqiçlarning tugamagan muddatlari (hamma xodim köradi) hamda
 * xodimning özi studiyalarga bergan topşiriqlar.
 */
export async function getCalendarEvents(
  fromISO: string,
  toISO: string,
  viewerId: string,
): Promise<{ tasks: CalendarTask[]; markers: CalendarMarker[] }> {
  const [taskRows, projectRows, stageRows] = await Promise.all([
    db.execute(sql`
      select t.id, t.title, t.status, t.deadline,
        to_char(t.deadline at time zone 'Asia/Tashkent', 'YYYY-MM-DD') as date,
        exists (select 1 from task_assignees ta where ta.task_id = t.id and ta.viewed_at is not null) as seen,
        p.name as "projectName"
      from tasks t
      left join projects p on p.id = t.project_id
      where t.created_by_user_id = ${viewerId}
        and (t.deadline at time zone 'Asia/Tashkent')::date between ${fromISO}::date and ${toISO}::date
      order by t.deadline, t.created_at
    `) as unknown as Promise<(Omit<CalendarTask, "deadline"> & { deadline: string | Date })[]>,
    db
      .select({ id: projects.id, name: projects.name, date: sql<string>`to_char(${projects.deadline}, 'YYYY-MM-DD')` })
      .from(projects)
      .where(
        and(LIVE_PROJECT, ne(projects.status, "completed"), isNotNull(projects.deadline), gte(projects.deadline, fromISO), lte(projects.deadline, toISO)),
      )
      .orderBy(asc(projects.name)),
    db
      .select({
        stageId: projectStages.id,
        projectId: projectStages.projectId,
        name: projectStages.name,
        projectName: projects.name,
        date: sql<string>`to_char(${projectStages.plannedDeadline}, 'YYYY-MM-DD')`,
      })
      .from(projectStages)
      .innerJoin(projects, eq(projects.id, projectStages.projectId))
      .where(
        and(
          LIVE_PROJECT,
          isNotNull(projectStages.plannedDeadline),
          gte(projectStages.plannedDeadline, fromISO),
          lte(projectStages.plannedDeadline, toISO),
          ne(projectStages.status, "completed"),
        ),
      )
      .orderBy(asc(projects.name)),
  ]);

  // Oxirgi bosqiç muddati odatda loyiha muddati bilan bir kunda: bitta film bir kunda ikki marta çiqmasin.
  const projectDays = new Set(projectRows.map((r) => `${r.id} ${r.date}`));

  return {
    tasks: taskRows.map((r) => ({ ...r, deadline: new Date(r.deadline).toISOString() })),
    markers: [
      ...projectRows.map((r) => ({ key: `p-${r.id}`, date: r.date, type: "project" as const, title: r.name, subtitle: null, href: `/projects/${r.id}` })),
      // Avval loyiha (sarlavha), söng qaysi bosqiç (ikkinçi qator).
      ...stageRows.filter((r) => !projectDays.has(`${r.projectId} ${r.date}`)).map((r) => ({
        key: `s-${r.stageId}`,
        date: r.date,
        type: "stage" as const,
        title: r.projectName,
        subtitle: r.name,
        href: `/projects/${r.projectId}/stages/${r.stageId}`,
      })),
    ],
  };
}
