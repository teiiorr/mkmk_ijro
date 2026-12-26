"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { smetaArchiveFiles, smetaArchiveSessions } from "@/lib/db/schema";
import { requirePosition } from "@/lib/session";
import { logActivity } from "@/lib/audit";
import { deleteFileByUrl } from "@/lib/upload";
import { err, ok, type ActionResult } from "@/lib/action-result";
import { COUNCIL_MANAGERS } from "@/lib/councils/expert-archive";
import { isManifestNumber } from "@/lib/smeta-docs/manifest";

// Fayllar /api/files/smeta-docs route'i orqali oqim bilan yuklanadi (skanlar 30 MB dan katta):
// bu yerda faqat sonlar va öçiriş.

const number = z.number().int().min(1).max(9999);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const revalidate = () => revalidatePath("/kengashlar/smeta");
const manager = () => requirePosition([...COUNCIL_MANAGERS]);

/** Yangi son ochadi. Manifestda yoki bazada bor raqam — number_taken. */
export async function addSmetaSession(input: { number: number; heldOn?: string | null }): Promise<ActionResult<{ number: number }>> {
  const me = await manager();
  const n = number.safeParse(input.number);
  const date = isoDate.nullable().safeParse(input.heldOn ?? null);
  if (!n.success || !date.success) return err("invalid");
  if (isManifestNumber(n.data)) return err("number_taken");
  const [row] = await db
    .insert(smetaArchiveSessions)
    .values({ number: n.data, heldOn: date.data, createdByUserId: me.id })
    .onConflictDoNothing()
    .returning({ number: smetaArchiveSessions.number });
  if (!row) return err("number_taken");
  await logActivity({ userId: me.id, action: "smeta_archive.session_added", entityType: "smeta_archive_session", newValue: { number: n.data, heldOn: date.data } });
  revalidate();
  return ok({ number: n.data });
}

/** Son sanasini qöyadi yoki olib taşlaydi (manifestdagi sanasiz sonlar uçun ham). */
export async function setSmetaSessionDate(sessionNumber: number, heldOn: string | null): Promise<ActionResult> {
  const me = await manager();
  const n = number.safeParse(sessionNumber);
  const date = isoDate.nullable().safeParse(heldOn);
  if (!n.success || !date.success) return err("invalid");
  await db
    .insert(smetaArchiveSessions)
    .values({ number: n.data, heldOn: date.data, createdByUserId: me.id })
    .onConflictDoUpdate({ target: smetaArchiveSessions.number, set: { heldOn: date.data } });
  await logActivity({ userId: me.id, action: "smeta_archive.session_dated", entityType: "smeta_archive_session", newValue: { number: n.data, heldOn: date.data } });
  revalidate();
  return ok();
}

/** Tizimdan ochilgan bösh sonni öçiradi. Manifest sonlari va hujjati bor son öçirilmaydi. */
export async function deleteSmetaSession(sessionNumber: number): Promise<ActionResult> {
  const me = await manager();
  const n = number.safeParse(sessionNumber);
  if (!n.success) return err("invalid");
  if (isManifestNumber(n.data)) return err("forbidden");
  const [hasFiles] = await db.select({ id: smetaArchiveFiles.id }).from(smetaArchiveFiles).where(eq(smetaArchiveFiles.sessionNumber, n.data)).limit(1);
  if (hasFiles) return err("session_not_empty");
  const [row] = await db.delete(smetaArchiveSessions).where(eq(smetaArchiveSessions.number, n.data)).returning({ number: smetaArchiveSessions.number });
  if (!row) return err("not_found");
  await logActivity({ userId: me.id, action: "smeta_archive.session_deleted", entityType: "smeta_archive_session", oldValue: { number: n.data } });
  revalidate();
  return ok();
}

/** Arxivga qöşilgan bitta faylni öçiradi (yozuv va diskdagi fayl). Manifest fayllariga tegmaydi. */
export async function deleteSmetaFile(fileId: string): Promise<ActionResult> {
  const me = await manager();
  const id = z.string().uuid().safeParse(fileId);
  if (!id.success) return err("invalid");
  const [row] = await db
    .delete(smetaArchiveFiles)
    .where(eq(smetaArchiveFiles.id, id.data))
    .returning({ url: smetaArchiveFiles.fileUrl, name: smetaArchiveFiles.fileName, number: smetaArchiveFiles.sessionNumber });
  if (!row) return err("not_found");
  await deleteFileByUrl(row.url);
  await logActivity({ userId: me.id, action: "smeta_archive.file_removed", entityType: "smeta_archive_session", oldValue: { number: row.number, file: row.name } });
  revalidate();
  return ok();
}
