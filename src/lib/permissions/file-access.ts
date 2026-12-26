import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, projectStages, externalCompanies, taskAssignees, type Position } from "@/lib/db/schema";
import { isCompanyStudioOfProject } from "@/server/queries/studio";
import { can } from "@/lib/permissions/capabilities";
import { canSeeEmployees } from "@/lib/permissions/employees";
import { canEditMoney, canSeeMoney } from "@/lib/permissions/money";
import { canViewTask } from "@/server/queries/task-access";

/**
 * Markazlashgan fayl-kirish avtorizatsiyasi (IDOR'ga qarshi).
 *
 * Yuklamalar `UPLOAD_DIR/<type>/<entityId>/<file>` ko'rinishida saqlanadi. Ilgari
 * faqat `employee-docs` obyekt bo'yicha tekshirilardi — qolgan hamma narsa (loyiha,
 * bosqich, chat) har qanday tizimga kirgan foydalanuvchiga, jumladan kontragentga ochiq edi. Bu guard har bir tur uchun kirishni cheklaydi.
 */

export type FileAccessUser = { id: string; email: string; position: Position; departmentId?: string | null };

/** Kontragent faqat o'z studiyasi biriktirilgan loyihaning fayllarini ko'ra oladi. */
async function contractorOwnsProject(user: FileAccessUser, projectId: string): Promise<boolean> {
  const [prj] = await db
    .select({ ec: projects.externalCompanyId })
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);
  if (!prj) return false;
  const [company] = await db
    .select({ id: externalCompanies.id })
    .from(externalCompanies)
    .where(sql`lower(${externalCompanies.contactEmail}) = ${user.email.toLowerCase()}`)
    .limit(1);
  if (!company) return false;
  return isCompanyStudioOfProject(projectId, company.id, prj.ec);
}

/**
 * `segs` — yuklamalar ildiziga nisbatan normallashtirilgan yo'l segmentlari
 * (masalan ["project-docs", "<projectId>", "<file>"]). Kirishga ruxsat bo'lsa true.
 */
export async function canAccessFile(user: FileAccessUser, segs: string[]): Promise<boolean> {
  const type = (segs[0] ?? "").toLowerCase();
  const isContractor = user.position === "kontragent";

  // Past maxfiylikdagi ko'rsatuv aktivlari — har qanday tizimga kirgan foydalanuvchi.
  if (["avatars", "studio-logos"].includes(type)) {
    return true;
  }

  // Xodim hujjatlari (pasport, shartnoma): faqat hujjat egasi yoki Xodimlar bölimiga kirişi bor HR.
  if (type === "employee-docs") {
    const ownerId = (segs[1] ?? "").toLowerCase();
    return user.id.toLowerCase() === ownerId || (can(user.position, "hr.documents") && canSeeEmployees(user));
  }

  // Loyihaga bog'liq: project-docs/<projectId>, chat/<projectId>.
  if (type === "project-docs" || type === "chat") {
    const projectId = segs[1];
    if (!projectId) return false;
    if (!isContractor) return true; // ichki xodimlar loyihalarni ko'radi
    return contractorOwnsProject(user, projectId);
  }

  // Tölov hisob-fakturalari: stage-payments/<stageId>. Summalar bor, şuning uçun xodimlardan
  // faqat pulni köra oladiganlar; studiya esa öz loyihasining fakturasini köradi.
  if (type === "stage-payments") {
    const stageId = segs[1];
    if (!stageId) return false;
    if (!isContractor) return (await canSeeMoney(user)) || (await canEditMoney(user));
    const [row] = await db
      .select({ projectId: projectStages.projectId })
      .from(projectStages)
      .where(eq(projectStages.id, stageId))
      .limit(1);
    if (!row) return false;
    return contractorOwnsProject(user, row.projectId);
  }

  // Bosqichga bog'liq: stage-docs/<stageId> → loyihaga yechamiz.
  if (type === "stage-docs") {
    const stageId = segs[1];
    if (!stageId) return false;
    if (!isContractor) return true;
    const [row] = await db
      .select({ projectId: projectStages.projectId })
      .from(projectStages)
      .where(eq(projectStages.id, stageId))
      .limit(1);
    if (!row) return false;
    return contractorOwnsProject(user, row.projectId);
  }

  // Topşiriq hujjatlari va javob fayllari: task-attachments/<taskId>, task-responses/<taskId>.
  // Içki xodim — topşiriqni köra oladigan bölsa (canViewTask); studiya — faqat öziga berilgani.
  if (type === "task-attachments" || type === "task-responses") {
    const taskId = segs[1];
    if (!taskId) return false;
    if (!isContractor) return canViewTask(user, taskId);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(taskId)) return false;
    const [row] = await db
      .select({ u: taskAssignees.userId })
      .from(taskAssignees)
      .where(and(eq(taskAssignees.taskId, taskId), eq(taskAssignees.userId, user.id)))
      .limit(1);
    return !!row;
  }

  // Noma'lum tur — ichki xodimga ruxsat, kontragentga yo'q (xavfsiz standart).
  return !isContractor;
}
