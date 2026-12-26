import "server-only";
import { revalidatePath } from "next/cache";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, projectStatusUpdates, projectTypes } from "@/lib/db/schema";
import { logActivity } from "@/lib/audit";
import { parseCsv, extractRows, planStatusSync, type SheetRow } from "./sheet-parse";

/**
 * Google Sheets'dagi "Лойиҳа ҳолати" (joriy holat) ustunini ilovadagi
 * projects.currentStatus bilan sinxronlaydi. Manba — odam qölida yuritiladigan,
 * kirill alifbosidagi, bölimlarga ajratilgan hisobot varaği; şuning uçun tahlil
 * moslaşuvçan, moslaştiriş esa xavfsizlikka qaratilgan: FAQAT aniq bitta moslik
 * topilганda va matn ösgan bölsagina yoziladi. Heç qaçon öçirmaydi, heç qaçon
 * yangi loyiha yaratmaydi, boş qiymat bilan üstiga yozmaydi.
 */

// CSV manzili FAQAT muhit özgaruvçisidan (SHEET_STATUS_CSV_URL) olinadi, masalan
// link orqali köriş oçiq varaqning ".../export?format=csv" manzili (gid berilmasa
// Google birinçi körinadigan varaqni qaytaradi). Standart manzil YÖQ: özgaruvçi
// böş bölsa sinxron öçirilgan hisoblanadi va heç qanday tarmoq sörovi yuborilmaydi.
export const SHEET_NOT_CONFIGURED = "sheet_not_configured";

export function sheetCsvUrl(): string | null {
  const url = process.env.SHEET_STATUS_CSV_URL?.trim();
  return url ? url : null;
}

export type SyncResult = {
  ok: boolean;
  dryRun: boolean;
  fetched: number; // varaqdan olingan (name,status) juftlari
  updated: { id: string; name: string; from: string | null; to: string }[];
  unchanged: number;
  /** Qölda yozilgani varaqnikidan dolzarbroq bölib qolgan loyihalar. */
  keptManual: string[];
  ambiguous: { name: string; count: number }[]; // bir necha loyihaga mos keldi
  unmatched: string[]; // heç bir loyihaga mos kelmadi
  error?: string;
};

async function fetchCsv(url: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20_000);
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: ctrl.signal,
      headers: { "user-agent": "sheet-status-sync" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`sheet_http_${res.status}`);
    // Hajmni bufferlaşdan OLDIN, imkon bölsa, Content-Length böyiça rad etamiz.
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > 8_000_000) throw new Error("sheet_too_large");
    const text = await res.text();
    if (text.length > 8_000_000) throw new Error("sheet_too_large");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

// Server içidagi 5 daqiqalik taymer va GitHub cron bir vaqtga tuşsa, ikkinçisi
// birinçisining natijasini kutadi: audit jurnalida ikki marta yozuv paydo bölmaydi.
let inflight: Promise<SyncResult> | null = null;

/**
 * Asosiy sinxronlaş. dryRun=true bölsa heç narsa yozmaydi — faqat nima özgarişini
 * qaytaradi (yoziş oldidan tekşiriş uçun). Har qanday olib keliş/tahlil xatosida
 * yoki juftlar umuman topilmasa — heç narsani özgartirmaydi (buzuq/böş varaq
 * mavjud holatlarni öçirib yubormasligi uçun).
 */
type SyncOpts = {
  dryRun?: boolean;
  revalidate?: boolean;
  /** Varaq matnini joriy holati farq qiladigan barça mos loyihalarga yozadi. */
  force?: boolean;
};

export async function syncProjectStatusesFromSheet(opts: SyncOpts = {}): Promise<SyncResult> {
  if (opts.dryRun) return runSync(opts);
  // force bir oddiy sinxron davom etayotganda kelsa, uni kutib, keyin öz işini qiladi.
  if (opts.force && inflight) await inflight.catch(() => undefined);
  inflight ??= runSync(opts).finally(() => { inflight = null; });
  return inflight;
}

async function runSync(opts: SyncOpts): Promise<SyncResult> {
  const dryRun = !!opts.dryRun;
  const result: SyncResult = { ok: false, dryRun, fetched: 0, updated: [], unchanged: 0, keptManual: [], ambiguous: [], unmatched: [] };

  // Manzil sozlanmagan → sinxron öçirilgan: tarmoqqa ham, DB'ga ham tegmaymiz.
  const url = sheetCsvUrl();
  if (!url) {
    result.error = SHEET_NOT_CONFIGURED;
    return result;
  }

  let pairs: SheetRow[];
  try {
    const csv = await fetchCsv(url);
    pairs = extractRows(parseCsv(csv));
  } catch (e) {
    result.error = e instanceof Error ? e.message : "fetch_failed";
    return result;
  }
  result.fetched = pairs.length;
  // Xavfsizlik toʼsiği: hiç juftlik yöq = tahlil buzilgan yoki varaq böş → toʼxtaymiz.
  if (pairs.length === 0) {
    result.error = "no_rows_parsed";
    return result;
  }

  const all = await db
    .select({
      id: projects.id,
      name: projects.name,
      currentStatus: projects.currentStatus,
      sheetSyncedStatus: projects.sheetSyncedStatus,
      typeCode: projectTypes.code,
    })
    .from(projects)
    .leftJoin(projectTypes, eq(projectTypes.id, projects.projectTypeId));

  // Har loyihaning oxirgi qölda saqlangan matni: joriy matn aynan şu bölsa, uning vaqti
  // varaq bilan "kim dolzarbroq" soliştirişda işlatiladi.
  const manual = await db
    .selectDistinctOn([projectStatusUpdates.projectId], {
      projectId: projectStatusUpdates.projectId,
      text: projectStatusUpdates.text,
      at: projectStatusUpdates.createdAt,
    })
    .from(projectStatusUpdates)
    .orderBy(projectStatusUpdates.projectId, desc(projectStatusUpdates.createdAt));
  const lastManual = new Map(manual.map((m) => [m.projectId, m]));
  const squash = (v: string | null | undefined) => (v ?? "").replace(/\s+/g, " ").trim();
  const withManual = all.map((p) => {
    const m = lastManual.get(p.id);
    return { ...p, manualAt: m && squash(m.text) === squash(p.currentStatus) ? m.at : null };
  });

  const { plans, kept, unchanged, ambiguous, unmatched } = planStatusSync(pairs, withManual, { force: opts.force });
  result.unchanged = unchanged;
  result.keptManual = kept.map((k) => k.name);
  result.ambiguous = ambiguous;
  result.unmatched = unmatched;

  if (!dryRun) {
    // Qölda yozilgani qoladi; varaqning yangi matni eslab qolinadi, aks holda har 5 daqiqada
    // qayta soliştirilardi. Varaq yana özgarsa, raqobat qaytadan bölib ötadi.
    for (const k of kept) {
      await db.update(projects).set({ sheetSyncedStatus: k.sheetText }).where(eq(projects.id, k.id));
    }
    for (const plan of plans) {
      await db.update(projects).set({ currentStatus: plan.to, sheetSyncedStatus: plan.to, updatedAt: new Date() }).where(eq(projects.id, plan.id));
      try {
        await logActivity({
          userId: null,
          action: "project.status_synced",
          entityType: "project",
          entityId: plan.id,
          oldValue: { currentStatus: plan.from },
          newValue: { currentStatus: plan.to, source: "google_sheet" },
        });
      } catch { /* audit — ikkinçi darajali, sinxronni toʼxtatmaydi */ }
    }
    // Yangilangan bölsa — sahifalarni qayta yaratamiz, toki yangi holat darhol körinsin.
    // Fon taymeri sörov kontekstidan taşqarida işlaydi: u yerda revalidatePath çaqirilmaydi
    // (sahifalar dinamik, maʼlumot keşlanmaydi, keyingi oçilişda yangi holat körinadi).
    if (plans.length && opts.revalidate !== false) {
      revalidatePath("/dashboard");
      revalidatePath("/projects");
      revalidatePath("/contractors");
      for (const plan of plans) {
        revalidatePath(`/projects/${plan.id}`);
        revalidatePath(`/contractor/projects/${plan.id}`);
      }
    }
  }

  result.updated = plans;
  result.ok = true;
  return result;
}
