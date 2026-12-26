import "server-only";
import { randomInt } from "node:crypto";
import QRCode from "qrcode";
import { PDFDocument } from "pdf-lib";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { appSettings, taskAssignees, taskAttachments, taskResolutions, tasks, users } from "@/lib/db/schema";
import { storeStream, deleteFileByUrl } from "@/lib/upload";
import { renderFishkaPage } from "@/lib/pdf/fishka";
import { isTaskSupervisor } from "@/lib/permissions/task-supervisors";
import {
  FISHKA_SERIES_START,
  fishkaSeries,
  orderAddressees,
  resolutionCode,
  resolutionName,
  uzDate,
  type FishkaSeries,
} from "./fishka-format";
import { taskAttachmentDir } from "./attachments";
import { WORK_TYPE_DEFAULT } from "./task-types";

export { FISHKA_MAX_BYTES } from "./fishka-format";

/**
 * "Fishka": topşiriqqa biriktirilayotgan PDF'ning boşiga rezolyutsiya varağini (namunadagi
 * birinçi sahifa) qöşadi. Raqam seriya böyiça: "Xat" va "XDFU" topşiriqlari alohida, 1 dan boşlab.
 */
const SIGNER_TITLE = "Ижро этувчи директор";
// Raqam olişni ketma-ket qiladi: ikki kişi bir vaqtda bossa ham raqamlar takrorlanmaydi.
const FISHKA_LOCK_KEY = 760_049;

export class FishkaError extends Error {}

/**
 * Fishka avtomatik faqat topşiriq nazoratçisi yuklagan xatlarga
 * qöyiladi: raqamlar jurnalini u yuritadi. Boşqalar "Xat"/"XDFU" topşiriqlariga ham fayllarni
 * oddiy hujjat sifatida, fishkasiz biriktiradi.
 */
export async function canUseFishka(user: { id: string; email: string }): Promise<boolean> {
  return isTaskSupervisor(user);
}

type Db = Pick<typeof db, "select">;

// Navbatdagi raqam hisoblagiçi (app_settings), har seriyaga alohida: egasi uni Egasi panelida
// özgartira oladi. Yöq bölsa, seriyadagi eng katta raqam + 1 (boşlanğiç raqamdan kam emas).
const NEXT_KEY: Record<FishkaSeries, string> = { xat: "fishka_next_number", xdfu: "fishka_next_number_xdfu" };

/** Seriyada `from` dan boşlab birinçi band bölmagan raqam. */
async function firstFreeFrom(conn: Db, series: FishkaSeries, from: number): Promise<number> {
  const taken = await conn
    .select({ n: taskResolutions.number })
    .from(taskResolutions)
    .where(and(eq(taskResolutions.series, series), sql`${taskResolutions.number} >= ${from}`))
    .orderBy(asc(taskResolutions.number));
  let n = from;
  for (const row of taken) {
    if (row.n === n) n++;
    else if (row.n > n) break;
  }
  return n;
}

/** Seriyadagi navbatdagi raqam: hisoblagiç (bölsa) yoki eng katta + 1; band raqam ötkazib yuboriladi. */
async function globalNextNumber(conn: Db, series: FishkaSeries): Promise<number> {
  const [setting] = await conn
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(eq(appSettings.key, NEXT_KEY[series]))
    .limit(1);
  let from = setting ? Number.parseInt(setting.value, 10) : Number.NaN;
  if (!Number.isFinite(from) || from < 1) {
    const start = FISHKA_SERIES_START[series];
    const [row] = await conn
      .select({ max: sql<number | null>`max(${taskResolutions.number})` })
      .from(taskResolutions)
      .where(eq(taskResolutions.series, series));
    from = Math.max(start, Number(row?.max ?? start - 1) + 1);
  }
  return firstFreeFrom(conn, series, from);
}

/**
 * Topşiriqda hujjati öçirilgan fishka (raqami band, fayli yöq). Öşa topşiriqqa yangi PDF
 * qöşilsa, yangi raqam olinmaydi: hujjat almaştirilgan, raqam unga qaytadi.
 */
async function freedResolution(conn: Db, taskId: string, series: FishkaSeries) {
  const [row] = await conn
    .select({ id: taskResolutions.id, number: taskResolutions.number })
    .from(taskResolutions)
    .where(and(eq(taskResolutions.taskId, taskId), eq(taskResolutions.series, series), isNull(taskResolutions.attachmentId)))
    .orderBy(asc(taskResolutions.number))
    .limit(1);
  return row ?? null;
}

/**
 * Şu topşiriqqa keyingi PDF qaysi raqamni oladi (körsatiş uçun; haqiqiy raqam yuklaşda
 * qulf ostida olinadi): almaştirilgan hujjatning raqami yoki umumiy navbatdagi raqam.
 */
export async function nextFishkaNumber(series: FishkaSeries, taskId?: string): Promise<number> {
  if (taskId) {
    const freed = await freedResolution(db, taskId, series);
    if (freed) return freed.number;
  }
  return globalNextNumber(db, series);
}

/** Egasi panelidan: seriyadagi keyingi hujjat şu raqamni oladi (band bölsa, undan keyingi böşi). */
export async function setFishkaNextNumber(series: FishkaSeries, n: number): Promise<void> {
  await db
    .insert(appSettings)
    .values({ key: NEXT_KEY[series], value: String(n) })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: String(n), updatedAt: new Date() } });
}

const tashkentDay = (d: Date) => new Date(d.getTime() + 5 * 3600e3).toISOString().slice(0, 10);

async function loadCoverData(taskId: string) {
  const [t] = await db
    .select({ deadline: tasks.deadline, mainId: tasks.assignedToUserId, workType: tasks.workType, taskType: tasks.taskType })
    .from(tasks)
    .where(eq(tasks.id, taskId))
    .limit(1);
  if (!t) throw new FishkaError("not_found");

  const series = fishkaSeries(t.taskType);
  if (!series) throw new FishkaError("fishka_not_applicable");

  const people = await db
    .select({ id: users.id, fullName: users.fullName, position: users.position })
    .from(taskAssignees)
    .innerJoin(users, eq(users.id, taskAssignees.userId))
    .where(eq(taskAssignees.taskId, taskId))
    .orderBy(asc(taskAssignees.createdAt));

  const [director] = await db
    .select({ fullName: users.fullName })
    .from(users)
    .where(and(eq(users.position, "direktor"), eq(users.status, "active"), eq(users.hidden, false)))
    .orderBy(asc(users.createdAt))
    .limit(1);

  return {
    series,
    // Lavozimi yuqori bölgan yuqorida; asosiy ijroçi qalin va tagiga çizilgan.
    addressees: orderAddressees(people, t.mainId),
    // Topşiriqdagi "Ish turi"; kiritilmagan bölsa namunadagi standart ibora.
    text: t.workType?.trim() || WORK_TYPE_DEFAULT,
    deadline: t.deadline ? uzDate(tashkentDay(new Date(t.deadline))) : null,
    signerName: director ? resolutionName(director.fullName) : "",
  };
}

async function loadPdf(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes);
  } catch (e) {
    // Parol bilan himoyalangan PDF'ga sahifa qöşib bölmaydi.
    const msg = e instanceof Error ? e.message : "";
    throw new FishkaError(/encrypt/i.test(msg) ? "fishka_encrypted" : "fishka_bad_pdf");
  }
}

/**
 * PDF'ning boşiga fishka qöşib, topşiriqqa biriktiradi. Seriya topşiriq turidan olinadi; raqam
 * va noyob kod fayl hamda reestr yozuvi bilan bitta tranzaksiyada olinadi: xato bölsa raqam
 * band qilinmaydi, diskdagi fayl öçiriladi.
 */
export async function attachPdfWithFishka(opts: {
  taskId: string;
  fileName: string;
  bytes: Uint8Array;
  userId: string;
  appUrl: string;
}): Promise<{ attachmentId: string; number: number; code: string; series: FishkaSeries }> {
  const original = await loadPdf(opts.bytes);
  const cover = await loadCoverData(opts.taskId);
  const qrDataUrl = await QRCode.toDataURL(`${opts.appUrl}/tasks/${opts.taskId}`, {
    margin: 2,
    width: 300,
    errorCorrectionLevel: "M",
  });

  let storedUrl: string | null = null;
  try {
    return await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${FISHKA_LOCK_KEY})`);
      // Hujjat almaştirilsa (eskisi öçirilgan) raqam öşa qoladi, aks holda navbatdagisi.
      const { series } = cover;
      const freed = await freedResolution(tx, opts.taskId, series);
      let number: number;
      if (freed) {
        number = freed.number;
      } else {
        number = await globalNextNumber(tx, series);
        // Hisoblagiç keyingi raqamga suriladi (xato bölsa tranzaksiya bilan birga qaytadi).
        await tx
          .insert(appSettings)
          .values({ key: NEXT_KEY[series], value: String(number + 1) })
          .onConflictDoUpdate({ target: appSettings.key, set: { value: String(number + 1), updatedAt: new Date() } });
      }

      let code = "";
      for (let i = 0; i < 10 && !code; i++) {
        const candidate = resolutionCode(String(randomInt(0, 100_000_000)).padStart(8, "0"));
        const taken = await tx.select({ id: taskResolutions.id }).from(taskResolutions).where(eq(taskResolutions.code, candidate)).limit(1);
        if (taken.length === 0) code = candidate;
      }
      if (!code) throw new FishkaError("fishka_failed");

      const coverPdf = await PDFDocument.load(
        await renderFishkaPage({
          code,
          number,
          date: uzDate(tashkentDay(new Date())),
          addressees: cover.addressees,
          text: cover.text,
          deadline: cover.deadline,
          signerName: cover.signerName,
          signerTitle: SIGNER_TITLE,
          qrDataUrl,
        }),
      );
      const merged = await PDFDocument.create();
      const [coverPage] = await merged.copyPages(coverPdf, [0]);
      merged.addPage(coverPage);
      for (const page of await merged.copyPages(original, original.getPageIndices())) merged.addPage(page);
      merged.setTitle(original.getTitle() ?? opts.fileName.replace(/\.pdf$/i, ""));
      const bytes = await merged.save();

      const body = new ReadableStream<Uint8Array>({
        start(c) {
          c.enqueue(bytes);
          c.close();
        },
      });
      const stored = await storeStream(body, {
        fileName: opts.fileName,
        subdir: taskAttachmentDir(opts.taskId),
        mimeType: "application/pdf",
        declaredSize: bytes.length,
      });
      storedUrl = stored.url;

      const [att] = await tx
        .insert(taskAttachments)
        .values({
          taskId: opts.taskId,
          fileUrl: stored.url,
          fileName: stored.originalName.slice(0, 255),
          fileSize: stored.size,
          fileMimeType: "application/pdf",
          uploadedByUserId: opts.userId,
        })
        .returning({ id: taskAttachments.id });
      // Yangi varaq yangi kod oladi ("kod doim har xil"), raqam esa almaştirilganda saqlanadi.
      if (freed) {
        await tx
          .update(taskResolutions)
          .set({ attachmentId: att.id, code, createdByUserId: opts.userId, createdAt: new Date() })
          .where(eq(taskResolutions.id, freed.id));
      } else {
        await tx.insert(taskResolutions).values({
          taskId: opts.taskId,
          attachmentId: att.id,
          series,
          number,
          code,
          createdByUserId: opts.userId,
        });
      }
      return { attachmentId: att.id, number, code, series };
    });
  } catch (e) {
    if (storedUrl) await deleteFileByUrl(storedUrl);
    throw e;
  }
}
