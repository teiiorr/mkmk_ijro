"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { randomBytes, randomInt } from "node:crypto";
import {
  users,
  passwordResetTokens,
  invitations,
  employeeProfiles,
  employeeDocuments,
  positionHistory,
  POSITIONS,
} from "@/lib/db/schema";
import { requireEmployeesAccess, requireUser } from "@/lib/session";
import { hashPassword } from "@/lib/auth/password";
import { isOwner } from "@/lib/permissions/owner";
import { mailConfigured, renderInvitationEmail, sendMail } from "@/lib/email";
import { logActivity } from "@/lib/audit";
import { can } from "@/lib/permissions";
import { storeFile, deleteFileByUrl, readFileArg } from "@/lib/upload";
import type { FileArg } from "@/lib/files/send";
import { type ActionResult, err, ok } from "@/lib/action-result";

const internalPositions = POSITIONS.filter((p) => p !== "kontragent");

// --- Yangi xodimni taklif qiliş ---
const inviteEmployeeSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2).max(255),
  position: z.enum(internalPositions as [string, ...string[]]),
  departmentId: z.string().uuid().nullable().optional(),
  reportsToUserId: z.string().uuid().nullable().optional(),
  locale: z.string().default("ru"),
});

/** Taklif yaratadi va havolasini qaytaradi: poçta ulanmagan bölsa, rahbar uni xodimga özi yuboradi. */
export async function inviteEmployee(formData: FormData): Promise<ActionResult<{ link: string; mailed: boolean }>> {
  const me = await requireEmployeesAccess(["direktor", "orinbosar", "hr"]);
  if (!can(me.position, "employees.create")) return { ok: false, error: "forbidden" };

  const parsed = inviteEmployeeSchema.safeParse({
    email: String(formData.get("email") ?? "").toLowerCase(),
    fullName: formData.get("fullName"),
    position: formData.get("position"),
    departmentId: formData.get("departmentId") || null,
    reportsToUserId: formData.get("reportsToUserId") || null,
    locale: formData.get("locale") ?? "ru",
  });
  if (!parsed.success) return { ok: false, error: "invalid" };

  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data.email)).limit(1);
  if (existing.length > 0) return { ok: false, error: "email_taken" };

  const { email, fullName, departmentId = null, reportsToUserId = null, locale } = parsed.data;
  const token = randomBytes(32).toString("hex");
  await db.insert(invitations).values({
    email,
    fullName,
    position: parsed.data.position as Exclude<(typeof POSITIONS)[number], "kontragent">,
    departmentId,
    reportsToUserId,
    token,
    invitedByUserId: me.id,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  const link = `${process.env.APP_URL ?? "http://localhost:3000"}/invite/${token}`;
  let mailed = mailConfigured();
  if (mailed) {
    const mail = renderInvitationEmail(fullName, link, locale);
    await sendMail({ to: email, subject: mail.subject, html: mail.html }).catch((e) => {
      console.error("sendMail failed", e);
      mailed = false;
    });
  }

  await logActivity({
    userId: me.id,
    action: "employee.invited",
    entityType: "user",
    newValue: { email, position: parsed.data.position },
  });
  revalidatePath("/employees");
  return ok({ link, mailed });
}

// --- Lavozim / bölimni özgartiriş ---
const changePositionSchema = z.object({
  userId: z.string().uuid(),
  newPosition: z.enum(internalPositions as [string, ...string[]]),
  newDepartmentId: z.string().uuid().nullable().optional(),
  reportsToUserId: z.string().uuid().nullable().optional(),
  /** Lavozim yorliği örniga körsatiladigan erkin matnli lavozim nomi. */
  positionTitle: z.string().max(200).nullable().optional(),
  reason: z.string().max(500).optional(),
});

export async function changePosition(input: z.infer<typeof changePositionSchema>): Promise<ActionResult> {
  const me = await requireEmployeesAccess(["direktor", "orinbosar"]);
  if (!can(me.position, "users.assign_position")) return { ok: false, error: "forbidden" };

  const parsed = changePositionSchema.parse(input);
  const existing = await db.select().from(users).where(eq(users.id, parsed.userId)).limit(1);
  if (existing.length === 0) return { ok: false, error: "not_found" };
  const u = existing[0];

  await db.transaction(async (tx) => {
    await tx.insert(positionHistory).values({
      userId: u.id,
      oldPosition: u.position,
      newPosition: parsed.newPosition,
      oldDepartmentId: u.departmentId,
      newDepartmentId: parsed.newDepartmentId ?? null,
      changedByUserId: me.id,
      reason: parsed.reason ?? null,
    });
    await tx
      .update(users)
      .set({
        position: parsed.newPosition as (typeof POSITIONS)[number],
        positionTitle: parsed.positionTitle !== undefined ? (parsed.positionTitle?.trim() || null) : u.positionTitle,
        departmentId: parsed.newDepartmentId ?? null,
        reportsToUserId: parsed.reportsToUserId ?? u.reportsToUserId,
        updatedAt: new Date(),
      })
      .where(eq(users.id, u.id));
  });

  await logActivity({
    userId: me.id,
    action: "employee.position_changed",
    entityType: "user",
    entityId: u.id,
    oldValue: { position: u.position, departmentId: u.departmentId },
    newValue: { position: parsed.newPosition, departmentId: parsed.newDepartmentId },
  });
  revalidatePath(`/employees/${u.id}`);
  revalidatePath("/employees");
  return { ok: true };
}

// --- Xodimni arxivlaş / tiklaş ---
export async function archiveEmployee(userId: string, terminationDate: string): Promise<ActionResult> {
  const me = await requireEmployeesAccess(["direktor", "orinbosar", "hr"]);
  if (!can(me.position, "employees.archive")) return { ok: false, error: "forbidden" };
  await db
    .update(users)
    .set({ status: "archived", terminationDate, updatedAt: new Date() })
    .where(eq(users.id, userId));
  await logActivity({ userId: me.id, action: "employee.archived", entityType: "user", entityId: userId });
  revalidatePath(`/employees/${userId}`);
  revalidatePath("/employees");
  return { ok: true };
}

// Adaşib ketadigan belgilar (0/O, 1/l/I) yöq: parol telefondan ovoz bilan ham aytiladi.
const PASSWORD_GROUPS = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789"];

/** "Kx7m-Pq4r-Tz9w" kabi vaqtinçalik parol: 3 guruh, har birida katta, kiçik harf va raqam bor. */
function temporaryPassword(): string {
  const pick = (chars: string) => chars[randomInt(chars.length)];
  const all = PASSWORD_GROUPS.join("");
  const group = () => {
    const c = [...PASSWORD_GROUPS.map(pick), pick(all)];
    for (let i = c.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [c[i], c[j]] = [c[j], c[i]];
    }
    return c.join("");
  };
  return [group(), group(), group()].join("-");
}

/**
 * Xodim parolini yangi vaqtinçalik parolga almaştiradi (faqat tizim egasi). Parol bir
 * marta qaytariladi va heç qayerda saqlanmaydi: egasi uni xodimga özi yetkazadi, xodim
 * kirgaç Sozlamalarda öz parolini qöyadi. Eski "parolni tiklaş" havolalari bekor böladi.
 */
export async function resetEmployeePassword(userId: string): Promise<ActionResult<{ password: string }>> {
  const me = await requireUser();
  if (!isOwner(me.email)) return err("forbidden");
  if (!z.string().uuid().safeParse(userId).success) return err("not_found");
  // Öz parolini Sozlamalarda joriy parol bilan almaştiradi.
  if (userId === me.id) return err("forbidden");

  const password = temporaryPassword();
  const updated = await db
    .update(users)
    .set({ passwordHash: await hashPassword(password), updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning({ id: users.id });
  if (!updated.length) return err("not_found");
  await db.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
  await logActivity({ userId: me.id, action: "employee.password_reset", entityType: "user", entityId: userId });
  return ok({ password });
}

export async function restoreEmployee(userId: string) {
  const me = await requireEmployeesAccess(["direktor", "orinbosar", "hr"]);
  await db
    .update(users)
    .set({ status: "active", terminationDate: null, updatedAt: new Date() })
    .where(eq(users.id, userId));
  await logActivity({ userId: me.id, action: "employee.restored", entityType: "user", entityId: userId });
  revalidatePath(`/employees/${userId}`);
  revalidatePath("/employees");
}

// --- HR profilini yangilaş (pasport, INN, manzil, favqulodda aloqa va h.k.) ---
const profileSchema = z.object({
  userId: z.string().uuid(),
  birthDate: z.string().nullable().optional(),
  passportSerial: z.string().max(20).nullable().optional(),
  passportNumber: z.string().max(20).nullable().optional(),
  passportIssuedBy: z.string().nullable().optional(),
  passportIssuedDate: z.string().nullable().optional(),
  inn: z.string().max(20).nullable().optional(),
  address: z.string().nullable().optional(),
  emergencyContactName: z.string().max(255).nullable().optional(),
  emergencyContactPhone: z.string().max(50).nullable().optional(),
  emergencyContactRelation: z.string().max(100).nullable().optional(),
  maritalStatus: z.string().max(20).nullable().optional(),
  education: z.string().nullable().optional(),
  notesHr: z.string().nullable().optional(),
});

export async function upsertEmployeeProfile(input: z.infer<typeof profileSchema>): Promise<ActionResult> {
  const me = await requireEmployeesAccess(["direktor", "orinbosar", "hr"]);
  const res = profileSchema.safeParse(input);
  if (!res.success) return { ok: false, error: "invalid" };
  const parsed = res.data;
  // Faqat yuborilgan maydonlar yoziladi: undefined — tegilmaydi (masalan, forma notesHr
  // yubormasa, HR qaydlari öçib ketmaydi).
  const { userId, ...fields } = parsed;
  const patch = Object.fromEntries(
    Object.entries(fields).filter(([, v]) => v !== undefined),
  ) as Partial<typeof employeeProfiles.$inferInsert>;
  const values = { ...patch, userId, updatedAt: new Date() };
  const existing = await db
    .select({ userId: employeeProfiles.userId })
    .from(employeeProfiles)
    .where(eq(employeeProfiles.userId, parsed.userId))
    .limit(1);
  if (existing.length === 0) {
    await db.insert(employeeProfiles).values(values);
  } else {
    await db.update(employeeProfiles).set(values).where(eq(employeeProfiles.userId, parsed.userId));
  }
  await logActivity({
    userId: me.id,
    action: "employee.profile_updated",
    entityType: "user",
    entityId: parsed.userId,
  });
  revalidatePath(`/employees/${parsed.userId}`);
  return { ok: true };
}

// --- Xodim hujjatini yuklaş ---
export async function uploadEmployeeDocument(userId: string, documentType: string, title: string, file: FileArg): Promise<ActionResult<{ id: string; url: string }>> {
  const me = await requireEmployeesAccess(["direktor", "orinbosar", "hr"]);
  if (!can(me.position, "hr.documents")) return { ok: false, error: "forbidden" };
  const stored = await storeFile(await readFileArg(file), `employee-docs/${userId}`);
  const inserted = await db
    .insert(employeeDocuments)
    .values({
      userId,
      documentType,
      title,
      fileUrl: stored.url,
      fileSize: stored.size,
      fileMimeType: stored.mimeType,
      uploadedByUserId: me.id,
    })
    .returning({ id: employeeDocuments.id });
  await logActivity({
    userId: me.id,
    action: "employee.document_uploaded",
    entityType: "employee_document",
    entityId: inserted[0].id,
    newValue: { documentType, title, fileName: stored.originalName },
  });
  revalidatePath(`/employees/${userId}`);
  return { ok: true, id: inserted[0].id, url: stored.url };
}

export async function deleteEmployeeDocument(documentId: string) {
  const me = await requireEmployeesAccess(["direktor", "orinbosar", "hr"]);
  const row = await db.select().from(employeeDocuments).where(eq(employeeDocuments.id, documentId)).limit(1);
  if (row.length === 0) return;
  await deleteFileByUrl(row[0].fileUrl);
  await db.delete(employeeDocuments).where(eq(employeeDocuments.id, documentId));
  await logActivity({
    userId: me.id,
    action: "employee.document_deleted",
    entityType: "employee_document",
    entityId: documentId,
  });
  revalidatePath(`/employees/${row[0].userId}`);
}

// DIQQAT: "use server" faylidan faqat async funksiyalar eksport qilinadi. Boşqa qiymat
// (const, boolean, obyekt) eksporti butun modulni prod'da yiqitadi va BU fayldagi barça
// amallar ("Xatolik yuz berdi") işlamay qoladi. use-server-exports.test.ts buni tekşiradi.
