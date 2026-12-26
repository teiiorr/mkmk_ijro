"use server";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, like, or } from "drizzle-orm";
import { isoToDeadline } from "@/components/staff/task-edit/task-edit-logic";
import { z } from "zod";
import { db } from "@/lib/db";
import {
  tasks,
  taskAssignees,
  taskChecklistItems,
  taskComments,
  users,
  projects,
  externalCompanies,
  projectStages,
  deliverables,
  notifications,
  taskResolutions,
} from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { canAssignTaskTo, type ActorContext } from "@/lib/permissions";
import { canUserEditProjects } from "@/lib/permissions/grants";
import { postProjectMessage } from "@/server/actions/projects";
import { TASK_PRIORITIES } from "@/lib/permissions/tasks";
import { logActivity } from "@/lib/audit";
import { notify } from "@/lib/notifications";
import { deleteFileByUrl, deleteUploadDir, storeFile } from "@/lib/upload";
import { isOwner } from "@/lib/permissions/owner";
import { toPdfIfPossible } from "@/lib/files/to-pdf";
import { nextRegistrationNumber } from "@/lib/tasks/registration-number";
import { taskDeadlineRequests } from "@/lib/db/tables/task-edit";
import { ok, err, type ActionResult } from "@/lib/action-result";
import { isWorkType } from "@/lib/tasks/task-types";
import { canViewTask } from "@/server/queries/task-access";
import { responseBlocker, saveAssigneeResponse } from "@/lib/tasks/assignee-response";

/** Topshiriq yakunlanganda uning ochiq muddat soʻrovlari maʼnosiz — ularni bekor qilamiz (0031'gacha xavfsiz). */
async function cancelPendingDeadlineRequests(taskId: string, byUserId: string) {
  try {
    await db
      .update(taskDeadlineRequests)
      .set({ status: "cancelled", decidedAt: new Date(), decidedByUserId: byUserId })
      .where(and(eq(taskDeadlineRequests.taskId, taskId), eq(taskDeadlineRequests.status, "pending")));
  } catch { /* 0031 migratsiyasi hali qoʻllanmagan */ }
}

const createSchema = z.object({
  title: z.string().min(2).max(500),
  description: z.string().nullable().optional(),
  /** Asosiy ijroçi (moslik uçun saqlangan; task_assignees'ga ham qöşiladi). */
  assignedToUserId: z.string().uuid(),
  /** Qöşimça ijroçilar (köp ijroçili). Asosiy ijroçi bilan birlaştirilib, takrorlari olib taşlanadi. */
  additionalAssigneeIds: z.array(z.string().uuid()).optional(),
  projectId: z.string().uuid().nullable().optional(),
  milestoneId: z.string().uuid().nullable().optional(),
  parentTaskId: z.string().uuid().nullable().optional(),
  priority: z.enum(TASK_PRIORITIES),
  deadline: z.string().datetime().nullable().optional(),
  /** Ixtiyoriy hujjat raqami (xat, buyruq, bildirgi); böş satr saqlanmaydi. */
  documentNumber: z.string().trim().max(100).nullable().optional(),
  /** Ixtiyoriy topşiriq turi (erkin matn). */
  taskType: z.string().trim().max(100).nullable().optional(),
  /** "Ish turi": fishka varağidagi rezolyutsiya matni, faqat röyxatdagi iboralardan. */
  workType: z.string().trim().max(300).nullable().optional().refine(isWorkType, "invalid_work_type"),
});

export async function createTask(input: z.infer<typeof createSchema>): Promise<ActionResult<{ id: string }>> {
  const me = await requireUser();
  const parsed = createSchema.parse(input);

  const allAssigneeIds = Array.from(new Set([parsed.assignedToUserId, ...(parsed.additionalAssigneeIds ?? [])]));
  const a: ActorContext = { id: me.id, position: me.position, departmentId: me.departmentId };

  // Har bir ijroçiga ruxsat borligini tekşiramiz — bitta guruhli sörov bilan (har ijroçi uçun alohida sörovsiz).
  const assigneeRows = await db
    .select({ id: users.id, fullName: users.fullName, position: users.position, departmentId: users.departmentId })
    .from(users)
    .where(inArray(users.id, allAssigneeIds));
  const assigneeById = new Map(assigneeRows.map((u) => [u.id, u]));
  for (const uid of allAssigneeIds) {
    const u = assigneeById.get(uid);
    if (!u) return err("assignee_not_found");
    const b: ActorContext = { id: u.id, position: u.position, departmentId: u.departmentId };
    // `forbidden_assign` carries a name and has no `common.actionErrors` key — the
    // client cannot localize it, so we surface the generic `forbidden` code instead.
    if (!(await canAssignTaskTo(a, b))) return err("forbidden");
  }

  const regNum = await nextRegistrationNumber();

  const insertedId = await db.transaction(async (tx) => {
    const ins = await tx
      .insert(tasks)
      .values({
        registrationNumber: regNum,
        documentNumber: parsed.documentNumber || null,
        taskType: parsed.taskType || null,
        workType: parsed.workType || null,
        title: parsed.title,
        description: parsed.description ?? null,
        assignedToUserId: parsed.assignedToUserId,
        createdByUserId: me.id,
        projectId: parsed.projectId ?? null,
        milestoneId: parsed.milestoneId ?? null,
        parentTaskId: parsed.parentTaskId ?? null,
        priority: parsed.priority,
        deadline: parsed.deadline ? isoToDeadline(parsed.deadline.slice(0, 10)) : null,
        // Qölda "Boşlaş" bosqiçini ötkazib yuboramiz — topşiriqlar darrov in_progress holatida oçiladi.
        status: "in_progress",
      })
      .returning({ id: tasks.id });
    const id = ins[0].id;
    await tx.insert(taskAssignees).values(
      allAssigneeIds.map((uid) => ({ taskId: id, userId: uid, status: "in_progress" as const }))
    );
    return id;
  });

  await logActivity({
    userId: me.id,
    action: "task.created",
    entityType: "task",
    entityId: insertedId,
    newValue: { title: parsed.title, registrationNumber: regNum, assignees: allAssigneeIds },
  });
  await notify({
    userIds: allAssigneeIds,
    type: "task.assigned",
    title: `${regNum}: ${parsed.title}`,
    message: `Sizga yangi topshiriq yuklandi`,
    link: `/tasks/${insertedId}`,
    entityType: "task",
    entityId: insertedId,
  });
  const inserted = { id: insertedId };

  revalidatePath("/tasks");
  return ok({ id: inserted.id });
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
 * Studiyaga (kontragentga) vazifa beradi — "Studiyalar" bölimidan. Ichki vazifa
 * oqimidan ATAYLAB ajratilgan: bu yerda ijroçi — studiyaning kontragent
 * foydalanuvçisi, şu bois ichki `canAssignTaskTo` (u kontragentni bloklaydi)
 * chetlab ötiladi va o'rniga loyiha-muharrir huquqi tekşiriladi. Vazifa loyiha
 * bosqichiga bog'lanishi mumkin (ixtiyoriy; standart — joriy bosqich, uni mijoz
 * tanlaydi). Mavjud ichki vazifa mantig'iga tegilmaydi.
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
    link: `/contractor/tasks/${insertedId}`,
    entityType: "task",
    entityId: insertedId,
  });

  revalidatePath(`/contractor/tasks`);
  revalidatePath("/contractors");
  return ok({ id: insertedId });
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

/**
 * Topshiriq sub-resurslari (izoh / checklist / ilova) uchun kirish tekshiruvi (IDOR'ga qarshi):
 * yaratuvchi, ijrochi yoki rahbar (direktor/orinbosar) bo'lishi shart. Aks holda — forbidden.
 */
async function assertCanAccessTask(taskId: string, me: { id: string; position: string }): Promise<void> {
  if (me.position === "direktor" || me.position === "orinbosar") return;
  const [t] = await db.select({ createdBy: tasks.createdByUserId }).from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!t) throw new Error("not_found");
  if (t.createdBy === me.id) return;
  const [asg] = await db
    .select({ u: taskAssignees.userId })
    .from(taskAssignees)
    .where(and(eq(taskAssignees.taskId, taskId), eq(taskAssignees.userId, me.id)))
    .limit(1);
  if (!asg) throw new Error("forbidden");
}

const commentSchema = z.object({
  taskId: z.string().uuid(),
  content: z.string().min(1).max(5000),
  parentCommentId: z.string().uuid().nullable().optional(),
  mentions: z.array(z.string().uuid()).optional(),
});

export async function addComment(input: z.infer<typeof commentSchema>) {
  const me = await requireUser();
  const parsed = commentSchema.parse(input);
  // Sharhda topşiriqni köra oladigan har kim yozadi: belgilangan xodim ham javob qaytara olsin.
  if (!(await canViewTask(me, parsed.taskId))) throw new Error("forbidden");
  // Belgilaş topşiriqqa kiriş beradi. Uni faqat öz huquqi bilan köradiganlar (iştirokçi, rahbariyat)
  // bera oladi: yordamga çaqirilgan xodim boşqalarni belgilab, topşiriqni zanjir böyiça tarqatmaydi.
  const canGrant = await canViewTask(me, parsed.taskId, { viaMention: false });
  const mentions = canGrant ? (parsed.mentions ?? []).filter((id) => id !== me.id) : [];
  const inserted = await db
    .insert(taskComments)
    .values({
      taskId: parsed.taskId,
      userId: me.id,
      content: parsed.content,
      parentCommentId: parsed.parentCommentId ?? null,
      mentions: mentions.length ? mentions : null,
    })
    .returning({ id: taskComments.id });
  await logActivity({
    userId: me.id,
    action: "task.comment_added",
    entityType: "task",
    entityId: parsed.taskId,
    newValue: { commentId: inserted[0].id },
  });
  const t = await db.select().from(tasks).where(eq(tasks.id, parsed.taskId)).limit(1);
  if (t.length > 0) {
    const recipients = new Set<string>();
    recipients.add(t[0].assignedToUserId);
    recipients.add(t[0].createdByUserId);
    for (const uid of mentions) recipients.add(uid);
    recipients.delete(me.id);
    if (recipients.size > 0) {
      // Izohlar — ichki (xodimlar) hamkorligi; studiya vazifa sahifasida izoh körinmaydi,
      // shu bois kontragent qabul qiluvchilarni bildirishnomadan çiqaramiz (ölik havola bölmasin).
      const recs = await db.select({ id: users.id, position: users.position }).from(users).where(inArray(users.id, Array.from(recipients)));
      const staffRecipients = recs.filter((u) => u.position !== "kontragent").map((u) => u.id);
      if (staffRecipients.length > 0) {
        await notify({
          userIds: staffRecipients,
          type: "task.comment",
          title: `Comment on: ${t[0].title}`,
          message: parsed.content.slice(0, 280),
          link: `/tasks/${parsed.taskId}`,
          entityType: "task",
          entityId: parsed.taskId,
        });
      }
    }
  }
  revalidatePath(`/tasks/${parsed.taskId}`);
}

const checklistSchema = z.object({
  taskId: z.string().uuid(),
  content: z.string().min(1).max(500),
});

export async function addChecklistItem(input: z.infer<typeof checklistSchema>) {
  const me = await requireUser();
  const parsed = checklistSchema.parse(input);
  await assertCanAccessTask(parsed.taskId, me);
  await db.insert(taskChecklistItems).values({ taskId: parsed.taskId, content: parsed.content });
  revalidatePath(`/tasks/${parsed.taskId}`);
}

export async function toggleChecklistItem(itemId: string, taskId: string, done: boolean) {
  const me = await requireUser();
  const [item] = await db.select({ taskId: taskChecklistItems.taskId }).from(taskChecklistItems).where(eq(taskChecklistItems.id, itemId)).limit(1);
  if (!item) throw new Error("not_found");
  await assertCanAccessTask(item.taskId, me);
  await db
    .update(taskChecklistItems)
    .set({ isCompleted: done, completedAt: done ? new Date() : null })
    .where(eq(taskChecklistItems.id, itemId));
  revalidatePath(`/tasks/${taskId}`);
}

export async function deleteChecklistItem(itemId: string, taskId: string) {
  const me = await requireUser();
  const [item] = await db.select({ taskId: taskChecklistItems.taskId }).from(taskChecklistItems).where(eq(taskChecklistItems.id, itemId)).limit(1);
  if (!item) throw new Error("not_found");
  await assertCanAccessTask(item.taskId, me);
  await db.delete(taskChecklistItems).where(eq(taskChecklistItems.id, itemId));
  revalidatePath(`/tasks/${taskId}`);
}

// ---------- Köp ijroçili: javob topşiriş ----------
const responseSchema = z.object({
  taskId: z.string().uuid(),
  responseText: z.string().min(1).max(5000),
  /** Javobni tahrirlaşda: yangi fayl tanlanmasa, avvalgisi qoladi. */
  keepFile: z.boolean().optional(),
});

// Javobning özi yuklagan fayli (task-responses/...) öçirilishi mumkin; yordam fayli
// (task-contributions/...) javobga ulangan bölsa, u öz yozuviga tegişli, tegmaymiz.
const ownResponseFile = (url: string | null) => !!url && url.includes("/task-responses/");

export async function submitTaskResponse(input: z.infer<typeof responseSchema>, file?: File | null): Promise<ActionResult> {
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
      link: `/tasks/${id.data}`,
      entityType: "task",
      entityId: id.data,
    });
  }
  revalidatePath(`/tasks/${id.data}`);
  revalidatePath(`/contractor/tasks/${id.data}`);
  return ok();
}

// Yaratuvçi ayrim ijroçining javobini tasdiqlaydi / rad etadi
export async function reviewAssigneeResponse(
  taskId: string,
  assigneeUserId: string,
  decision: "completed" | "rejected",
  feedback?: string
): Promise<ActionResult> {
  const me = await requireUser();
  const t = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (t.length === 0) return err("not_found");
  const isCreator = t[0].createdByUserId === me.id || ["direktor", "orinbosar"].includes(me.position);
  if (!isCreator) return err("forbidden");
  // Yopilgan topşiriqda rad etiş uni yana in_progress'ga qaytarib yuborardi.
  if (t[0].status === "completed") return err("task_completed");

  await db
    .update(taskAssignees)
    .set({
      status: decision,
      completedAt: decision === "completed" ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(and(eq(taskAssignees.taskId, taskId), eq(taskAssignees.userId, assigneeUserId)));

  // Ota topşiriqni avtomatik sinxronlaymiz: agar barça ijroçilar yakunlagan bölsa,
  // butun topşiriqni yakunlangan deb belgilaymiz; agar kimdir rad etilgan bölsa,
  // topşiriqni yana in_progress holatiga qaytaramiz — şunda rad etilgan ijroçi
  // yaratuvçidan qölda holat özgartirişini kutmasdan qayta javob topşira oladi.
  const all = await db
    .select({ status: taskAssignees.status })
    .from(taskAssignees)
    .where(eq(taskAssignees.taskId, taskId));
  if (all.length > 0 && all.every((a) => a.status === "completed")) {
    await db
      .update(tasks)
      .set({ status: "completed", completedAt: new Date(), updatedAt: new Date() })
      .where(eq(tasks.id, taskId));
    await cancelPendingDeadlineRequests(taskId, me.id);
  } else if (decision === "rejected") {
    await db
      .update(tasks)
      .set({ status: "in_progress", updatedAt: new Date() })
      .where(eq(tasks.id, taskId));
    // Rad etilgan ijroçi qayta faollaştiriladi — u yangi javob yoza olsin.
    await db
      .update(taskAssignees)
      .set({ status: "in_progress", updatedAt: new Date() })
      .where(and(eq(taskAssignees.taskId, taskId), eq(taskAssignees.userId, assigneeUserId)));
  }

  await logActivity({
    userId: me.id,
    action: decision === "completed" ? "task.assignee_approved" : "task.assignee_rejected",
    entityType: "task",
    entityId: taskId,
    newValue: { assigneeUserId, feedback: feedback ?? null },
  });

  // Bildirishnoma havolasi qabul qiluvchi tomoniga mos bölishi kerak: studiya (kontragent)
  // ijrochi dashboard /tasks sahifasiga kira olmaydi (u yerdan qaytariladi).
  const [asg] = await db.select({ position: users.position }).from(users).where(eq(users.id, assigneeUserId)).limit(1);
  const reviewLink = asg?.position === "kontragent" ? `/contractor/tasks/${taskId}` : `/tasks/${taskId}`;
  await notify({
    userIds: [assigneeUserId],
    type: decision === "completed" ? "task.approved" : "task.rejected",
    title: `${t[0].title}`,
    message: decision === "completed" ? "Sizning javobingiz qabul qilindi." : feedback ?? "Sizning javobingiz rad etildi.",
    link: reviewLink,
    entityType: "task",
    entityId: taskId,
  });
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath(`/contractor/tasks/${taskId}`);
  return ok();
}

/**
 * Ommaviy (bulk) amal: tanlangan vazifalarga ustuvorlikni belgilaydi. Har bir vazifa
 * boʻyicha huquq tekshiriladi (yaratuvchi yoki direktor/oʻrinbosar); ruxsat yoʻqlari
 * jimgina tashlab ketiladi. affected — haqiqatda oʻzgartirilgan vazifalar soni.
 */
export async function bulkSetTaskPriority(
  ids: string[],
  priority: (typeof TASK_PRIORITIES)[number],
): Promise<ActionResult<{ affected: number }>> {
  const me = await requireUser();
  if (!Array.isArray(ids) || ids.length === 0) return err("invalid");
  if (!TASK_PRIORITIES.includes(priority)) return err("invalid");
  const isManager = ["direktor", "orinbosar"].includes(me.position);
  const rows = await db
    .select({ id: tasks.id, createdBy: tasks.createdByUserId })
    .from(tasks)
    .where(inArray(tasks.id, ids));
  const allowed = rows.filter((r) => isManager || r.createdBy === me.id).map((r) => r.id);
  if (allowed.length === 0) return err("forbidden");
  await db.update(tasks).set({ priority }).where(inArray(tasks.id, allowed));
  await logActivity({
    userId: me.id,
    action: "task.bulk_priority",
    entityType: "task",
    entityId: allowed[0],
    newValue: { priority, count: allowed.length },
  });
  revalidatePath("/tasks");
  return ok({ affected: allowed.length });
}

// Ijroçi özini "in_progress" (boşladi) deb belgilaydi


/**
 * Tizim egasi istalgan topşiriqni hamma uçun butunlay öçiradi: ijroçilar, javoblar, sharhlar,
 * fayllar, Fishka yozuvlari va topşiriq haqidagi bildirişnomalar bilan birga. Qaytarib bölmaydi,
 * şuning uçun nomi, raqami va Fishka raqamlari tarixda (activity_log) qoladi.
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
  const [assignees, fishka] = await Promise.all([
    db.select({ userId: taskAssignees.userId }).from(taskAssignees).where(eq(taskAssignees.taskId, id)),
    db.select({ series: taskResolutions.series, number: taskResolutions.number }).from(taskResolutions).where(eq(taskResolutions.taskId, id)),
  ]);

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
    // Qolgan hamma narsa (ijroçilar, sharhlar, fayl yozuvlari, Fishka, eslatmalar) CASCADE bilan ketadi.
    await tx.delete(tasks).where(eq(tasks.id, id));
  });
  await Promise.all(
    ["task-attachments", "task-responses", "task-contributions"].map((dir) => deleteUploadDir(`${dir}/${id}`)),
  );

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
      fishka: fishka.map((f) => `${f.series}:${f.number}`),
    },
  });
  // Topşiriq ro'yxatlar, kalendar, bosh sahifa va hisobotlarda turardi: hammasi yangilansin.
  revalidatePath("/", "layout");
  return ok();
}
