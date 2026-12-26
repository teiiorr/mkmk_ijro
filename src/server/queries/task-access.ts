import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { isOwner } from "@/lib/permissions/owner";
import { isTaskSupervisor } from "@/lib/permissions/task-supervisors";
import { isUuid } from "@/lib/tasks/attachments";

export type TaskViewer = { id: string; email: string; position: string; departmentId: string | null };

/**
 * Topşiriqni (sahifasi, hujjatlari, bosma nusxasi) kim köra oladi. Ijro nazorati bilan bir xil
 * doira, undan keng emas:
 * - topşiriq bergan va ijroçilar;
 * - sharhda belgilangan (@) xodim: undan yordam söralgan, topşiriq va hujjatlarni köradi;
 * - tizim egasi, direktor, örinbosar va topşiriq nazoratçisi (butun markaz);
 * - bölim boşlig'i: öz bölimi xodimi bergan topşiriqlar; koordinator: biriktirilgan bölimlarniki.
 * Studiya (kontragent) faqat öziga tayinlanganini köradi. Qolganlar — yöq: begona topşiriqni
 * havola yoki qidiruv orqali oçib bölmaydi.
 */
export async function canViewTask(
  viewer: TaskViewer,
  taskId: string,
  opts: { viaMention?: boolean } = {},
): Promise<boolean> {
  if (!isUuid(taskId)) return false;
  const rows = await db.execute(sql`
    select 1
    from tasks t
    left join users c on c.id = t.created_by_user_id
    where t.id = ${taskId} and ${await viewableTasksCond(viewer, opts)}
    limit 1
  `);
  return rows.length > 0;
}

/**
 * `canViewTask` qoidasi SQL şarti körinişida (aliaslar: t = tasks, c = topşiriq bergan xodim).
 * Röyxatlar (masalan, haftalik brifingdagi bölim kesimi) şu şart bilan süzilsa, havola
 * bosilganda topşiriq sahifasi ham albatta oçiladi: ikki qoida bir-biridan ajralmaydi.
 */
export async function viewableTasksCond(viewer: TaskViewer, opts: { viaMention?: boolean } = {}): Promise<SQL> {
  if (await seesAllTasks(viewer)) return sql`true`;

  const conds: SQL[] = [
    sql`t.created_by_user_id = ${viewer.id}`,
    sql`exists (select 1 from task_assignees ta where ta.task_id = t.id and ta.user_id = ${viewer.id})`,
  ];
  // Sharhda belgilanganlar (studiya emas: sharhlar içki hamkorlik). `viaMention: false` —
  // faqat öz huquqi bilan köradiganlarni tekşiriş uçun (belgilaş orqali kirgan hisobga olinmaydi).
  if (viewer.position !== "kontragent" && opts.viaMention !== false) conds.push(mentionedCond(sql`t.id`, viewer.id));
  if (viewer.position === "bolim_boshligi" && viewer.departmentId) {
    conds.push(sql`c.department_id = ${viewer.departmentId}`);
  }
  if (viewer.position === "koordinator") {
    conds.push(
      sql`c.department_id in (select ca.department_id from coordinator_assignments ca where ca.coordinator_user_id = ${viewer.id})`,
    );
  }
  return sql`(${sql.join(conds, sql` or `)})`;
}

/** Butun markaz topşiriqlarini köradiganlar: tizim egasi, direktor, örinbosar va topşiriq nazoratçisi. */
export async function seesAllTasks(viewer: TaskViewer): Promise<boolean> {
  if (viewer.position === "kontragent") return false;
  return isOwner(viewer.email) || viewer.position === "direktor" || viewer.position === "orinbosar" || isTaskSupervisor(viewer);
}

/** Xodim topşiriq sharhida (öçirilmagan) belgilanganmi. */
function mentionedCond(taskIdCol: unknown, userId: string): SQL {
  return sql`exists (select 1 from task_comments tc where tc.task_id = ${taskIdCol} and tc.deleted_at is null and ${userId}::uuid = any(tc.mentions))`;
}

/**
 * Qidiruv (Cmd+K) uçun torroq qoida: faqat topşiriq bergan, ijroçi yoki sharhda belgilangan
 * topşiriqlar. Hammasini faqat tizim egasi köradi. Natija `tasks` ustunlariga qöyiladigan şart.
 */
export function searchableTasksCond(viewer: { id: string; email: string }, taskIdCol: unknown, creatorCol: unknown): SQL {
  if (isOwner(viewer.email)) return sql`true`;
  return sql`(${creatorCol} = ${viewer.id} or exists (select 1 from task_assignees ta where ta.task_id = ${taskIdCol} and ta.user_id = ${viewer.id}) or ${mentionedCond(taskIdCol, viewer.id)})`;
}
