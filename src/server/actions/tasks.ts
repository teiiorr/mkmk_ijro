"use server";
import { revalidatePath } from "next/cache";
import { and, eq, like, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  tasks,
  taskAssignees,
  users,
  projects,
  externalCompanies,
  projectStages,
  deliverables,
  notifications,
} from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { canUserEditProjects } from "@/lib/permissions/grants";
import { postProjectMessage } from "@/server/actions/projects";
import { TASK_PRIORITIES } from "@/lib/permissions/tasks";
import { logActivity } from "@/lib/audit";
import { notify } from "@/lib/notifications";
import { deleteFileByUrl, deleteUploadDir, readFileArg, storeFile } from "@/lib/upload";
import type { FileArg } from "@/lib/files/send";
import { isOwner } from "@/lib/permissions/owner";
import { toPdfIfPossible } from "@/lib/files/to-pdf";
import { nextRegistrationNumber } from "@/lib/tasks/registration-number";
import { buildTaskDiff, fmtDdMm, isIsoDate, isoToDeadline, toTashkentIso, touchesLockedFields } from "@/lib/tasks/task-edit";
import { staffTaskPath, studioTaskPath } from "@/lib/tasks/links";
import { ok, err, type ActionResult } from "@/lib/action-result";
import { canManageStudioTask } from "@/server/queries/task-access";
import { responseBlocker, saveAssigneeResponse } from "@/lib/tasks/assignee-response";

/** Topşiriq özgardi: xodim va studiya sahifalari, studiya kartoçkasi va boş sahifa yangilanadi. */
function revalidateTask(taskId: string) {
  revalidatePath(staffTaskPath(taskId));
  revalidatePath(studioTaskPath(taskId));
  revalidatePath("/contractor/tasks");
  revalidatePath("/contractors", "layout");
}

const studioTaskSchema = z.object({
  projectId: z.string().uuid(),
  stageId: z.string().uuid().nullable().optional(),
  title: z.string().min(2).max(500),
  description: z.string().max(5000).nullable().optional(),
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  deadline: z.string().datetime().nullable().optional(),
  /** Ixtiyoriy hujjat raqami (xat, buyruq, bildirgi); böş satr saqlanmaydi. */
  documentNumber: z.string().trim().max(100).nullable().optional(),
  /** Ixtiyoriy topşiriq turi (erkin matn). */
  taskType: z.string().trim().max(100).nullable().optional(),
});

/**
 * Studiyaga (kontragentga) vazifa beradi, "Studiyalar" bölimidan. Ijroçi tanlanmaydi: u
 * loyihaga biriktirilgan studiyaning kabinet foydalanuvçisi. Vazifa loyiha bosqiçiga
 * boğlanişi mumkin (ixtiyoriy; standart joriy bosqiç, uni mijoz tanlaydi).
 */
export async function createStudioTask(input: z.infer<typeof studioTaskSchema>): Promise<ActionResult<{ id: string }>> {
  const me = await requireUser();
  const parsed = studioTaskSchema.parse(input);

  // Faqat loyiha muharrirlari studiyaga vazifa bera oladi (Studiyalar sahifasidagi isEditor bilan bir xil).
  const isEditor = await canUserEditProjects(me);
  if (!isEditor) return err("forbidden");

  // Loyiha → studiya (external_companies) → kontragent foydalanuvçini aniqlaymiz.
  const [prj] = await db
    .select({ id: projects.id, externalCompanyId: projects.externalCompanyId })
    .from(projects)
    .where(eq(projects.id, parsed.projectId))
    .limit(1);
  if (!prj || !prj.externalCompanyId) return err("not_a_studio_project");
  const [company] = await db
    .select({ email: externalCompanies.contactEmail })
    .from(externalCompanies)
    .where(eq(externalCompanies.id, prj.externalCompanyId))
    .limit(1);
  if (!company?.email) return err("studio_has_no_login");
  const [studioUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, company.email), eq(users.position, "kontragent")))
    .limit(1);
  if (!studioUser) return err("studio_has_no_login");

  // Bosqiç berilgan bölsa — u ayni şu loyihaga tegişli ekanini tekşiramiz.
  let stageId: string | null = null;
  if (parsed.stageId) {
    const [st] = await db
      .select({ id: projectStages.id })
      .from(projectStages)
      .where(and(eq(projectStages.id, parsed.stageId), eq(projectStages.projectId, parsed.projectId)))
      .limit(1);
    if (!st) return err("stage_not_in_project");
    stageId = st.id;
  }

  const regNum = await nextRegistrationNumber();
  const insertedId = await db.transaction(async (tx) => {
    const ins = await tx
      .insert(tasks)
      .values({
        registrationNumber: regNum,
        documentNumber: parsed.documentNumber || null,
        taskType: parsed.taskType || null,
        title: parsed.title,
        description: parsed.description ?? null,
        assignedToUserId: studioUser.id,
        createdByUserId: me.id,
        projectId: parsed.projectId,
        stageId,
        priority: parsed.priority,
        deadline: parsed.deadline ? isoToDeadline(parsed.deadline.slice(0, 10)) : null,
        status: "in_progress",
      })
      .returning({ id: tasks.id });
    const id = ins[0].id;
    await tx.insert(taskAssignees).values({ taskId: id, userId: studioUser.id, status: "in_progress" as const });
    return id;
  });

  await logActivity({
    userId: me.id,
    action: "task.created_for_studio",
    entityType: "task",
    entityId: insertedId,
    newValue: { title: parsed.title, registrationNumber: regNum, projectId: parsed.projectId, stageId },
  });
  await notify({
    userIds: [studioUser.id],
    type: "task.assigned",
    title: `${regNum}: ${parsed.title}`,
    message: "Sizga yangi vazifa berildi",
    // Studiya kontragent → öz Vazifalar sahifasidagi vazifaga bevosita ötadi.
    link: studioTaskPath(insertedId),
    entityType: "task",
    entityId: insertedId,
  });

  revalidateTask(insertedId);
  return ok({ id: insertedId });
}

const updateSchema = z.object({
  taskId: z.string().uuid(),
  title: z.string().trim().min(2).max(500),
  description: z.string().max(20000).nullable(),
  priority: z.enum(TASK_PRIORITIES),
  deadlineDate: z.string().refine(isIsoDate, "invalid_date").nullable(),
  documentNumber: z.string().trim().max(100).nullable(),
});

/** Uzun tavsif audit yozuvini şişirib yubormasin. */
const clip = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" && v.length > 2000 ? `${v.slice(0, 2000)}…` : v]));

/** Topşiriqni tahrirlaş. Muddat özgarsa, studiyaga xabar boradi; yopilganida faqat tavsif va hujjat raqami özgaradi. */
export async function updateTask(input: z.infer<typeof updateSchema>): Promise<ActionResult> {
  const me = await requireUser();
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return err("invalid");
  const p = parsed.data;

  const [t] = await db.select().from(tasks).where(eq(tasks.id, p.taskId)).limit(1);
  if (!t) return err("not_found");
  if (!(await canManageStudioTask(me, t))) return err("forbidden");

  const prevDeadline = t.deadline ? toTashkentIso(t.deadline) : null;
  const diff = buildTaskDiff(
    { title: t.title, description: t.description, priority: t.priority, deadlineDate: prevDeadline, documentNumber: t.documentNumber },
    p,
  );
  if (diff.changed.length === 0) return ok();
  if (t.status === "completed" && touchesLockedFields(diff)) return err("task_completed");

  const { deadlineDate, ...fields } = diff.next;
  await db
    .update(tasks)
    .set({
      ...fields,
      ...(diff.changed.includes("deadlineDate") ? { deadline: deadlineDate ? isoToDeadline(deadlineDate) : null } : {}),
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, t.id));

  await logActivity({
    userId: me.id,
    action: "task.updated",
    entityType: "task",
    entityId: t.id,
    oldValue: clip(diff.old),
    newValue: clip(diff.next),
  });

  if (diff.changed.includes("deadlineDate")) {
    const open = await db
      .select({ userId: taskAssignees.userId, status: taskAssignees.status })
      .from(taskAssignees)
      .where(eq(taskAssignees.taskId, t.id));
    const recipients = open.filter((a) => a.status !== "completed").map((a) => a.userId);
    if (recipients.length > 0) {
      const title = diff.next.title ?? t.title;
      const range = `${fmtDdMm(prevDeadline)} → ${fmtDdMm(deadlineDate ?? null)}`;
      await notify({
        userIds: recipients,
        type: "task.deadline_changed",
        title: t.registrationNumber ? `${t.registrationNumber}: ${title}` : title,
        message: `Muddat oʻzgardi: ${range} / Срок изменён: ${range}`,
        link: studioTaskPath(t.id),
        entityType: "task",
        entityId: t.id,
      });
    }
  }

  revalidateTask(t.id);
  return ok();
}

/**
 * Vazifani loyiha suhbatiga (chatiga) yuboradi — muhokama qiliş uçun. Vazifaning
 * bosqiç kanaliga (yoki umumiy kanalga) matnli xabar sifatida joylaştiriladi.
 * Ham studiya, ham nazoratchi mas'ul çaqira oladi: kirişni postProjectMessage
 * boşqaradi (studiya faqat öz loyihasiga; xodimlar erkin) va ikkinçi tomonni
 * xabardor qiladi ("eslatma").
 */
export async function shareTaskToChat(taskId: string): Promise<ActionResult> {
  await requireUser();
  const [task] = await db
    .select({ id: tasks.id, title: tasks.title, projectId: tasks.projectId, stageId: tasks.stageId, deadline: tasks.deadline, description: tasks.description })
    .from(tasks)
    .where(eq(tasks.id, taskId))
    .limit(1);
  if (!task || !task.projectId) return err("not_found");

  const lines = [`📋 Vazifa: «${task.title}»`];
  if (task.deadline) lines.push(`🗓 ${new Date(task.deadline).toISOString().slice(0, 10)}`);
  if (task.description?.trim()) lines.push("", task.description.trim());

  await postProjectMessage({
    projectId: task.projectId,
    ...(task.stageId ? { stageId: task.stageId } : {}),
    content: lines.join("\n"),
  });
  return ok();
}

// ---------- Studiya javobi ----------
const responseSchema = z.object({
  taskId: z.string().uuid(),
  responseText: z.string().min(1).max(5000),
  /** Javobni tahrirlaşda: yangi fayl tanlanmasa, avvalgisi qoladi. */
  keepFile: z.boolean().optional(),
});

// Faqat javobning özi yuklagan fayl (task-responses/...) öçiriladi.
const ownResponseFile = (url: string | null) => !!url && url.includes("/task-responses/");

export async function submitTaskResponse(input: z.infer<typeof responseSchema>, arg?: FileArg | null): Promise<ActionResult> {
  const me = await requireUser();
  const parsed = responseSchema.parse(input);

  // Çaqiruvçi ijroçi ekanligiga, javobi hali qabul qilinmaganiga va topşiriq yopilmaganiga işonç hosil qilamiz
  const blocker = await responseBlocker(parsed.taskId, me.id);
  if (blocker) return err(blocker);

  const [prev] = await db
    .select({ fileUrl: taskAssignees.responseFileUrl })
    .from(taskAssignees)
    .where(and(eq(taskAssignees.taskId, parsed.taskId), eq(taskAssignees.userId, me.id)))
    .limit(1);

  let stored: { url: string; name: string } | null | undefined = parsed.keepFile ? undefined : null;
  const file = arg ? await readFileArg(arg) : null;
  if (file && file.size > 0) {
    // Rasm va ofis hujjatlari javobda PDF bölib saqlanadi (aylantirib bölmasa, asl fayl).
    const saved = await storeFile(await toPdfIfPossible(file), `task-responses/${parsed.taskId}`);
    stored = { url: saved.url, name: saved.originalName };
  }

  await saveAssigneeResponse({ taskId: parsed.taskId, userId: me.id, text: parsed.responseText, file: stored });
  // Fayl almaştirilgan yoki olib taşlangan: eskisi diskda egasiz qolmasin.
  if (stored !== undefined && prev?.fileUrl && prev.fileUrl !== stored?.url && ownResponseFile(prev.fileUrl)) {
    await deleteFileByUrl(prev.fileUrl);
  }
  return ok();
}

/**
 * Ijroçi tekşiruvdagi javobini qaytarib oladi: javob öçadi, u yana "bajarilmoqda" holatiga
 * qaytadi va yangisini yoza oladi. Qabul qilingan javobni qaytarib bölmaydi.
 */
export async function withdrawTaskResponse(taskId: string): Promise<ActionResult> {
  const me = await requireUser();
  const id = z.string().uuid().safeParse(taskId);
  if (!id.success) return err("invalid");
  const blocker = await responseBlocker(id.data, me.id);
  if (blocker) return err(blocker);

  const [prev] = await db
    .select({ fileUrl: taskAssignees.responseFileUrl })
    .from(taskAssignees)
    .where(and(eq(taskAssignees.taskId, id.data), eq(taskAssignees.userId, me.id)))
    .limit(1);
  // Faqat tekşiruvdagi javob: yaratuvçi şu payt qaror qilgan bölsa, hech narsa özgarmaydi.
  const [row] = await db
    .update(taskAssignees)
    .set({ responseText: null, responseFileUrl: null, responseFileName: null, responseSubmittedAt: null, status: "in_progress", updatedAt: new Date() })
    .where(and(eq(taskAssignees.taskId, id.data), eq(taskAssignees.userId, me.id), eq(taskAssignees.status, "under_review")))
    .returning({ userId: taskAssignees.userId });
  if (!row) return err("already_decided");
  if (ownResponseFile(prev?.fileUrl ?? null)) await deleteFileByUrl(prev!.fileUrl!);

  // Boşqa tekşiruvdagi javob qolmagan bölsa, topşiriq ham "bajarilmoqda"ga qaytadi.
  const reviewing = await db
    .select({ u: taskAssignees.userId })
    .from(taskAssignees)
    .where(and(eq(taskAssignees.taskId, id.data), eq(taskAssignees.status, "under_review")))
    .limit(1);
  if (reviewing.length === 0) {
    await db
      .update(tasks)
      .set({ status: "in_progress", updatedAt: new Date() })
      .where(and(eq(tasks.id, id.data), eq(tasks.status, "under_review")));
  }

  await logActivity({ userId: me.id, action: "task.response_withdrawn", entityType: "task", entityId: id.data });
  const [t] = await db.select({ title: tasks.title, createdBy: tasks.createdByUserId }).from(tasks).where(eq(tasks.id, id.data)).limit(1);
  if (t && t.createdBy !== me.id) {
    await notify({
      userIds: [t.createdBy],
      type: "task.response_withdrawn",
      title: `Javob qaytarib olindi: ${t.title}`,
      message: `${me.fullName} javobini qaytarib oldi, yangisini yozadi.`,
      link: staffTaskPath(id.data),
      entityType: "task",
      entityId: id.data,
    });
  }
  revalidateTask(id.data);
  return ok();
}

/**
 * Studiya javobini qabul qiladi yoki izoh bilan qaytaradi. Qabul qilinsa topşiriq yopiladi;
 * qaytarilsa u yana "bajarilmoqda" bölib, studiya yangi javob yoza oladi.
 */
export async function reviewAssigneeResponse(
  taskId: string,
  assigneeUserId: string,
  decision: "completed" | "rejected",
  feedback?: string,
): Promise<ActionResult> {
  const me = await requireUser();
  const [t] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!t) return err("not_found");
  if (!(await canManageStudioTask(me, t))) return err("forbidden");
  // Yopilgan topşiriqda rad etiş uni yana in_progress'ga qaytarib yuborardi.
  if (t.status === "completed") return err("task_completed");
  const note = feedback?.trim() || null;

  const now = new Date();
  const [row] = await db
    .update(taskAssignees)
    .set({
      status: decision === "completed" ? "completed" : "in_progress",
      completedAt: decision === "completed" ? now : null,
      updatedAt: now,
    })
    .where(and(eq(taskAssignees.taskId, taskId), eq(taskAssignees.userId, assigneeUserId)))
    .returning({ userId: taskAssignees.userId });
  if (!row) return err("assignee_not_found");

  const statuses = await db.select({ status: taskAssignees.status }).from(taskAssignees).where(eq(taskAssignees.taskId, taskId));
  const done = statuses.every((a) => a.status === "completed");
  if (done || decision === "rejected") {
    await db
      .update(tasks)
      .set({ status: done ? "completed" : "in_progress", completedAt: done ? now : null, updatedAt: now })
      .where(eq(tasks.id, taskId));
  }

  await logActivity({
    userId: me.id,
    action: decision === "completed" ? "task.assignee_approved" : "task.assignee_rejected",
    entityType: "task",
    entityId: taskId,
    newValue: { assigneeUserId, feedback: note },
  });
  await notify({
    userIds: [assigneeUserId],
    type: decision === "completed" ? "task.approved" : "task.rejected",
    title: t.title,
    message: decision === "completed" ? "Sizning javobingiz qabul qilindi." : (note ?? "Sizning javobingiz rad etildi."),
    link: studioTaskPath(taskId),
    entityType: "task",
    entityId: taskId,
  });
  revalidateTask(taskId);
  return ok();
}

/**
 * Tizim egasi topşiriqni hamma uçun butunlay öçiradi: javob, fayllar va topşiriq haqidagi
 * bildirişnomalar bilan birga. Qaytarib bölmaydi, şuning uçun nomi va raqami tarixda qoladi.
 */
export async function deleteTask(taskId: string): Promise<ActionResult> {
  const me = await requireUser();
  if (!isOwner(me.email)) return err("forbidden");
  const parsed = z.string().uuid().safeParse(taskId);
  if (!parsed.success) return err("invalid");
  const id = parsed.data;

  const [t] = await db
    .select({ title: tasks.title, registrationNumber: tasks.registrationNumber, createdBy: tasks.createdByUserId })
    .from(tasks)
    .where(eq(tasks.id, id))
    .limit(1);
  if (!t) return err("not_found");
  const assignees = await db.select({ userId: taskAssignees.userId }).from(taskAssignees).where(eq(taskAssignees.taskId, id));

  await db.transaction(async (tx) => {
    // Loyiha topşirmalari (deliverables) loyihaga tegişli: topşiriq bilan birga yöqolmasin.
    await tx.update(deliverables).set({ taskId: null }).where(eq(deliverables.taskId, id));
    // Öçgan topşiriqqa olib boradigan bildirişnomalar qolmasin (havola 404 bölardi).
    await tx
      .delete(notifications)
      .where(
        or(
          and(eq(notifications.relatedEntityType, "task"), eq(notifications.relatedEntityId, id)),
          like(notifications.link, `%/tasks/${id}%`),
        ),
      );
    // Qolgan hamma narsa (studiya javobi, fayl yozuvlari, eslatmalar) CASCADE bilan ketadi.
    await tx.delete(tasks).where(eq(tasks.id, id));
  });
  await Promise.all(["task-attachments", "task-responses"].map((dir) => deleteUploadDir(`${dir}/${id}`)));

  await logActivity({
    userId: me.id,
    action: "task.deleted",
    entityType: "task",
    entityId: id,
    oldValue: {
      title: t.title,
      registrationNumber: t.registrationNumber,
      createdBy: t.createdBy,
      assignees: assignees.map((a) => a.userId),
    },
  });
  // Topşiriq studiya kartoçkasi, kalendar va studiya kabinetida turardi: hammasi yangilansin.
  revalidatePath("/", "layout");
  return ok();
}
