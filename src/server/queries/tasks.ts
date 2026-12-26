import "server-only";
import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { queryVariants } from "@/lib/search-layout";
import { departments, projectStages, projects, taskAssignees, taskAttachments, tasks, users } from "@/lib/db/schema";
import { listTaskAttachments } from "@/server/queries/task-attachments";

export type TaskListFilters = {
  /** Faqat şu foydalanuvçiga (studiya kabineti) berilgan topşiriqlar. */
  assigneeId?: string;
  /** Faqat şu studiya loyihalari böyiça topşiriqlar ("Studiyalar" sahifasi). */
  companyId?: string;
  search?: string | null;
  take?: number;
};

/** Studiyalarga berilgan topşiriqlar: yangisi birinçi. */
export async function listTasks(f: TaskListFilters) {
  const conds: (SQL | undefined)[] = [];
  if (f.search) {
    // Klaviatura joylaşuvini sezmaydi: asl va almaştirilgan (RU<->US) variant har bir ustunda.
    const patterns = queryVariants(f.search).map((v) => `%${v}%`);
    conds.push(or(...patterns.flatMap((s) => [ilike(tasks.title, s), ilike(tasks.description, s), ilike(tasks.documentNumber, s)])));
  }
  const mine = f.assigneeId
    ? sql`EXISTS (SELECT 1 FROM ${taskAssignees} ta WHERE ta.task_id = ${tasks.id} AND ta.user_id = ${f.assigneeId})`
    : undefined;
  conds.push(mine);
  if (f.companyId) conds.push(eq(projects.externalCompanyId, f.companyId));

  return db
    .select({
      id: tasks.id,
      title: tasks.title,
      status: tasks.status,
      priority: tasks.priority,
      deadline: tasks.deadline,
      createdAt: tasks.createdAt,
      projectId: tasks.projectId,
      projectName: projects.name,
      attachmentCount: sql<number>`(SELECT count(*)::int FROM ${taskAttachments} ta WHERE ta.task_id = ${tasks.id})`,
      // "Koʻrilmagan" belgisi: studiya topşiriqni oçganmi.
      seen: sql<boolean>`EXISTS (SELECT 1 FROM ${taskAssignees} ta WHERE ta.task_id = ${tasks.id} AND ta.viewed_at IS NOT NULL)`,
    })
    .from(tasks)
    .leftJoin(projects, eq(projects.id, tasks.projectId))
    .where(and(...conds))
    .orderBy(desc(tasks.createdAt))
    .limit(f.take ?? 500);
}

export type TaskListItem = Awaited<ReturnType<typeof listTasks>>[number];

/** Bitta topşiriq: kim bergan, qaysi loyiha va bosqiç, studiya javobi va hujjatlar. */
export async function getTask(id: string) {
  const [task] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  if (!task) return null;
  const [[creator], [project], [stage], assignees, attachments] = await Promise.all([
    db
      .select({ id: users.id, fullName: users.fullName, position: users.position, avatarUrl: users.avatarUrl, departmentName: departments.name })
      .from(users)
      .leftJoin(departments, eq(departments.id, users.departmentId))
      .where(eq(users.id, task.createdByUserId))
      .limit(1),
    task.projectId
      ? db
          .select({ id: projects.id, name: projects.name, companyId: projects.externalCompanyId })
          .from(projects)
          .where(eq(projects.id, task.projectId))
          .limit(1)
      : Promise.resolve([]),
    task.stageId
      ? db.select({ id: projectStages.id, name: projectStages.name }).from(projectStages).where(eq(projectStages.id, task.stageId)).limit(1)
      : Promise.resolve([]),
    db
      .select({
        userId: taskAssignees.userId,
        fullName: users.fullName,
        status: taskAssignees.status,
        responseText: taskAssignees.responseText,
        responseFileUrl: taskAssignees.responseFileUrl,
        responseFileName: taskAssignees.responseFileName,
        responseSubmittedAt: taskAssignees.responseSubmittedAt,
        viewedAt: taskAssignees.viewedAt,
      })
      .from(taskAssignees)
      .innerJoin(users, eq(users.id, taskAssignees.userId))
      .where(eq(taskAssignees.taskId, id))
      .orderBy(asc(taskAssignees.createdAt)),
    listTaskAttachments(id),
  ]);

  return { task, creator: creator ?? null, project: project ?? null, stage: stage ?? null, assignees, attachments };
}

/** Bosqiçga mas'ul qilib tayinlaş mumkin bölgan içki xodimlar (faol, yaşirilmagan). */
export async function listAssignableUsers() {
  return db
    .select({
      id: users.id,
      fullName: users.fullName,
      position: users.position,
      departmentId: users.departmentId,
      departmentName: departments.name,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .leftJoin(departments, eq(departments.id, users.departmentId))
    .where(and(eq(users.status, "active"), sql`${users.position} <> 'kontragent'`, eq(users.hidden, false)))
    .orderBy(users.fullName);
}
