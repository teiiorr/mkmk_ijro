import "server-only";
import { sheetCsvUrl, syncProjectStatusesFromSheet } from "./sheet-status";

// Joriy holatni Google Sheets'dan server içida har N daqiqada tortadi. GitHub cron
// bunga yaramaydi: "har 2 soatda" deb yozilgan joblar amalda 5-8 soatda bir işlardi.
// Bitta instansli prod (next start) uçun yetarli; HMR/qayta import ikkinçi
// taymer oçmasligi uçun globalThis'da saqlanadi.
const g = globalThis as unknown as { __sheetSyncTimer?: ReturnType<typeof setInterval> };

export function startSheetSyncSchedule(): void {
  if (g.__sheetSyncTimer) return;
  // Varaq manzili va maxfiy söz berilmaguncha sinxron öçiq (endpoint ham 503 qaytaradi).
  if (!process.env.SHEET_SYNC_SECRET || !sheetCsvUrl()) return;
  const minutes = Number(process.env.SHEET_SYNC_INTERVAL_MIN ?? 5);
  if (!Number.isFinite(minutes) || minutes <= 0) return;

  const tick = async () => {
    try {
      const r = await syncProjectStatusesFromSheet({ revalidate: false });
      if (!r.ok) {
        console.warn(`[sheet-sync] ${r.error ?? "failed"}`);
        return;
      }
      if (r.updated.length > 0) console.info(`[sheet-sync] yangilandi: ${r.updated.map((u) => u.name).join(", ")}`);
    } catch (e) {
      // Google yoki DB vaqtinça javob bermasa, keyingi aylanişda qayta urinadi.
      console.error("[sheet-sync]", e);
    }
  };

  g.__sheetSyncTimer = setInterval(tick, minutes * 60_000);
  // unref: taymer jarayonni tirik uşlab turmasin (töxtatiş va build tösiqsiz).
  g.__sheetSyncTimer.unref();
  // Ilk sinxron server isinib olgandan keyin, deploydan söng kutib turmasdan.
  setTimeout(tick, 30_000).unref();
}
