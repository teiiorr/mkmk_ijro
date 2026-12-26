"use server";
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { expertCouncilFiles, expertCouncilSessions } from "@/lib/db/schema";
import { requirePosition } from "@/lib/session";
import { logActivity } from "@/lib/audit";
import { deleteFileByUrl, isForbiddenExt, MAX_UPLOAD_BYTES, storeFile } from "@/lib/upload";
import { err, ok, type ActionResult } from "@/lib/action-result";
import { COUNCIL_MANAGERS, EXPERT_DOC_CATEGORIES } from "@/lib/councils/expert-archive";

const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const revalidate = () => revalidatePath("/kengashlar/ekspert");
const manager = () => requirePosition([...COUNCIL_MANAGERS]);

const sessionSchema = z.object({
  /** Berilmasa, oxirgi sondan keyingisi. */
  number: z.number().int().min(1).max(9999).nullable().optional(),
  heldOn: isoDate.nullable().optional(),
});

/** Yangi son qöşadi (bör hujjatlar bölimlari bilan). Raqam band bölsa number_taken. */
export async function addExpertSession(input: z.infer<typeof sessionSchema>): Promise<ActionResult<{ id: string; number: number }>> {
  const me = await manager();
  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) return err("invalid");
  let number = parsed.data.number ?? null;
  if (number == null) {
    const [r] = await db.select({ max: sql<number>`coalesce(max(${expertCouncilSessions.number}), 0)::int` }).from(expertCouncilSessions);
    number = (r?.max ?? 0) + 1;
  }
  const [row] = await db
    .insert(expertCouncilSessions)
    .values({ number, heldOn: parsed.data.heldOn ?? null, createdByUserId: me.id })
    .onConflictDoNothing()
    .returning({ id: expertCouncilSessions.id });
  if (!row) return err("number_taken");
  await logActivity({ userId: me.id, action: "expert_archive.session_added", entityType: "expert_council_session", entityId: row.id, newValue: { number } });
  revalidate();
  return ok({ id: row.id, number });
}

/** Son sanasini qöyadi yoki olib taşlaydi. */
export async function setExpertSessionDate(sessionId: string, heldOn: string | null): Promise<ActionResult> {
  const me = await manager();
  const id = uuid.safeParse(sessionId);
  const date = isoDate.nullable().safeParse(heldOn);
  if (!id.success || !date.success) return err("invalid");
  const [row] = await db
    .update(expertCouncilSessions)
    .set({ heldOn: date.data })
    .where(eq(expertCouncilSessions.id, id.data))
    .returning({ id: expertCouncilSessions.id });
  if (!row) return err("not_found");
  await logActivity({ userId: me.id, action: "expert_archive.session_dated", entityType: "expert_council_session", entityId: id.data, newValue: { heldOn: date.data } });
  revalidate();
  return ok();
}

/** Bösh sonni öçiradi; hujjatlari bor son öçirilmaydi (tasodifan arxiv yöqolmasin). */
export async function deleteExpertSession(sessionId: string): Promise<ActionResult> {
  const me = await manager();
  const id = uuid.safeParse(sessionId);
  if (!id.success) return err("invalid");
  const [hasFiles] = await db.select({ id: expertCouncilFiles.id }).from(expertCouncilFiles).where(eq(expertCouncilFiles.sessionId, id.data)).limit(1);
  if (hasFiles) return err("session_not_empty");
  const [row] = await db.delete(expertCouncilSessions).where(eq(expertCouncilSessions.id, id.data)).returning({ number: expertCouncilSessions.number });
  if (!row) return err("not_found");
  await logActivity({ userId: me.id, action: "expert_archive.session_deleted", entityType: "expert_council_session", entityId: id.data, oldValue: { number: row.number } });
  revalidate();
  return ok();
}

/** Songa bitta hujjat qöşadi (mijoz fayllarni bittadan yuboradi: hajm çegarasi har sörovga). */
export async function uploadExpertFile(sessionId: string, category: string, file: File): Promise<ActionResult> {
  const me = await manager();
  const id = uuid.safeParse(sessionId);
  const cat = z.enum(EXPERT_DOC_CATEGORIES).safeParse(category);
  if (!id.success || !cat.success) return err("invalid");
  if (!(file instanceof File) || file.size === 0) return err("file_empty");
  if (file.size > MAX_UPLOAD_BYTES) return err("file_too_large");
  if (isForbiddenExt(file.name)) return err("ext_forbidden");

  const [session] = await db.select({ number: expertCouncilSessions.number }).from(expertCouncilSessions).where(eq(expertCouncilSessions.id, id.data)).limit(1);
  if (!session) return err("not_found");
  const stored = await storeFile(file, `expert-council/${id.data}`);
  try {
    await db.insert(expertCouncilFiles).values({
      sessionId: id.data,
      category: cat.data,
      fileUrl: stored.url,
      fileName: stored.originalName.slice(0, 255),
      fileSize: stored.size,
      uploadedByUserId: me.id,
    });
  } catch {
    // Son şu orada öçirilgan bölişi mumkin: yozuvsiz fayl diskda qolmasin.
    await deleteFileByUrl(stored.url);
    return err("upload_failed");
  }
  await logActivity({ userId: me.id, action: "expert_archive.file_added", entityType: "expert_council_session", entityId: id.data, newValue: { number: session.number, category: cat.data, file: stored.originalName } });
  revalidate();
  return ok();
}

/** Bitta hujjatni öçiradi (yozuv va diskdagi fayl). */
export async function deleteExpertFile(fileId: string): Promise<ActionResult> {
  const me = await manager();
  const id = uuid.safeParse(fileId);
  if (!id.success) return err("invalid");
  const [row] = await db
    .delete(expertCouncilFiles)
    .where(eq(expertCouncilFiles.id, id.data))
    .returning({ url: expertCouncilFiles.fileUrl, name: expertCouncilFiles.fileName, sessionId: expertCouncilFiles.sessionId });
  if (!row) return err("not_found");
  await deleteFileByUrl(row.url);
  await logActivity({ userId: me.id, action: "expert_archive.file_removed", entityType: "expert_council_session", entityId: row.sessionId, oldValue: { file: row.name } });
  revalidate();
  return ok();
}
