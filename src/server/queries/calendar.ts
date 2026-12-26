import "server-only";
import { and, eq, gte, isNotNull, lte, ne, sql } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { councilMeetings, projects, projectStages } from "@/lib/db/schema";

/** Kalendardagi topşiriq: holat rangi va fishka yorlığı uçun kerakli hamma narsa. */
export type CalendarTask = {
  id: string;
  title: string;
  status: string;
  deadline: string;
  /** Toshkent kuni, "YYYY-MM-DD". */
  date: string;
  seen: boolean;
  fishka: { s: string; n: number }[] | null;
  projectName: string | null;
  mainName: string | null;
  assigneeCount: number;
};

/** Topşiriq bölmagan belgilar: bosqiç muddati va kengaş majlisi. */
export type CalendarMarker = { date: string; type: "stage" | "meeting"; title: string; subtitle: string | null; href: string };

const FISHKA = sql`(select json_agg(json_build_object('s', r.series, 'n', r.number) order by r.series, r.number)
  from task_resolutions r where r.task_id = t.id and r.attachment_id is not null)`;
// Asosiy ijroçi (yöq bölsa istalgan ijroçi) topşiriqni oçganmi.
const MAIN_SEEN = sql`exists (select 1 from task_assignees ta where ta.task_id = t.id and ta.viewed_at is not null
  and ta.user_id = coalesce(t.assigned_to_user_id, ta.user_id))`;
const DAY = sql`to_char(t.deadline at time zone 'Asia/Tashkent', 'YYYY-MM-DD')`;
const IN_RANGE = (from: string, to: string) =>
  sql`t.deadline is not null and (t.deadline at time zone 'Asia/Tashkent')::date between ${from}::date and ${to}::date`;

type Row = Omit<CalendarTask, "deadline"> & { deadline: string | Date };
const normalize = (rows: Row[]): CalendarTask[] =>
  rows.map((r) => ({ ...r, deadline: new Date(r.deadline).toISOString(), assigneeCount: Number(r.assigneeCount) || 0 }));

/**
 * Xodimning umumiy kalendari: faqat öziga tegişli topşiriqlar (bergan yoki ijroçi) va
 * barça bosqiç muddatlari, majlislar. Begona topşiriq nomlari körinmaydi.
 * "Koʻrildi": ijroçi bölsa öz körgani, bergan bölsa asosiy ijroçiniki.
 */
export async function getCalendarEvents(
  fromISO: string,
  toISO: string,
  viewerId: string,
): Promise<{ tasks: CalendarTask[]; markers: CalendarMarker[] }> {
  const taskRows = (await db.execute(sql`
    select t.id, t.title, t.status, t.deadline, ${DAY} as date,
      case when me.user_id is not null then me.viewed_at is not null else ${MAIN_SEEN} end as seen,
      ${FISHKA} as fishka,
      p.name as "projectName",
      u.full_name as "mainName",
      (select count(*)::int from task_assignees x where x.task_id = t.id) as "assigneeCount"
    from tasks t
    left join projects p on p.id = t.project_id
    left join users u on u.id = t.assigned_to_user_id
    left join task_assignees me on me.task_id = t.id and me.user_id = ${viewerId}
    where ${IN_RANGE(fromISO, toISO)} and (t.created_by_user_id = ${viewerId} or me.user_id is not null)
    order by t.deadline, t.created_at
  `)) as unknown as Row[];

  const stageRows = await db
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
        isNotNull(projectStages.plannedDeadline),
        gte(projectStages.plannedDeadline, fromISO),
        lte(projectStages.plannedDeadline, toISO),
        ne(projectStages.status, "completed"),
      ),
    );

  const meetingRows = await db
    .select({
      kind: councilMeetings.kind,
      title: councilMeetings.title,
      date: sql<string>`to_char(${councilMeetings.scheduledAt} AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD')`,
    })
    .from(councilMeetings)
    .where(sql`(${councilMeetings.scheduledAt} AT TIME ZONE 'Asia/Tashkent')::date BETWEEN ${fromISO}::date AND ${toISO}::date`);

  const t = await getTranslations();
  const kindLabel = (kind: string) =>
    kind === "ekspert" ? t("nav.ekspertKengash") : kind === "smeta" ? t("nav.smetaKengash") : kind;
  const markers: CalendarMarker[] = [
    // Avval loyiha (sarlavha), söng qaysi bosqiç (ikkinçi qator).
    ...stageRows.map((r) => ({
      date: r.date,
      type: "stage" as const,
      title: r.projectName,
      subtitle: r.name,
      href: `/projects/${r.projectId}/stages/${r.stageId}`,
    })),
    ...meetingRows.map((r) => ({
      date: r.date,
      type: "meeting" as const,
      title: r.title ?? kindLabel(r.kind),
      subtitle: null,
      href: `/kengashlar/${r.kind}`,
    })),
  ];
  return { tasks: normalize(taskRows), markers };
}

/**
 * Ijro kalendari (topşiriq nazoratçisi): muddati şu oraliqqa tuşgan topşiriqlar holati bilan.
 * `createdBy` berilsa, faqat öşa xodim bergan topşiriqlar.
 */
export async function getControlCalendarTasks(fromISO: string, toISO: string, createdBy: string | null): Promise<CalendarTask[]> {
  const rows = (await db.execute(sql`
    select t.id, t.title, t.status, t.deadline, ${DAY} as date,
      ${MAIN_SEEN} as seen,
      ${FISHKA} as fishka,
      p.name as "projectName",
      u.full_name as "mainName",
      (select count(*)::int from task_assignees x where x.task_id = t.id) as "assigneeCount"
    from tasks t
    left join projects p on p.id = t.project_id
    left join users u on u.id = t.assigned_to_user_id
    where ${IN_RANGE(fromISO, toISO)} ${createdBy ? sql`and t.created_by_user_id = ${createdBy}` : sql``}
    order by t.deadline, t.created_at
  `)) as unknown as Row[];
  return normalize(rows);
}
