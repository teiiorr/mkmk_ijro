import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { taskAssignees, tasks, type Position } from "@/lib/db/schema";
import { canViewContractorChats } from "@/lib/permissions/contractors";
import { canUserEditProjects } from "@/lib/permissions/grants";
import { isUuid } from "@/lib/tasks/attachments";
import { isTaskManager } from "@/lib/tasks/task-edit";

export type TaskViewer = { id: string; email: string; position: Position };

/**
 * Studiya topşiriğini boşqariş (tahrir, hujjat qöşiş, javobni qabul qiliş): bergan xodim,
 * direktor, örinbosar va loyiha muharrirlari. Studiyaning özi hech qaçon boşqarmaydi.
 */
export async function canManageStudioTask(viewer: TaskViewer, task: { createdByUserId: string }): Promise<boolean> {
  if (viewer.position === "kontragent") return false;
  return isTaskManager(viewer, task) || (await canUserEditProjects(viewer));
}

/**
 * Topşiriqni (sahifasi, hujjatlari, bosma nusxasi) kim köra oladi: boşqara oladiganlar,
 * "Studiyalar" bölimini köradigan xodimlar va topşiriq berilgan studiyaning özi.
 */
export async function canViewTask(viewer: TaskViewer, taskId: string): Promise<boolean> {
  if (!isUuid(taskId)) return false;
  if (viewer.position === "kontragent") {
    const [mine] = await db
      .select({ id: taskAssignees.taskId })
      .from(taskAssignees)
      .where(and(eq(taskAssignees.taskId, taskId), eq(taskAssignees.userId, viewer.id)))
      .limit(1);
    return !!mine;
  }
  const [task] = await db.select({ createdByUserId: tasks.createdByUserId }).from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!task) return false;
  return (await canManageStudioTask(viewer, task)) || canViewContractorChats(viewer);
}
