// Next server ishga tushganda bir marta çaqiriladi (Next 16: src/instrumentation.ts).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Faqat haqiqiy prod serverda: dev'da, `next build` paytida va Vercel'ning
  // serverless funksiyalarida fon taymeri maʼnosiz yoki zararli.
  if (process.env.NODE_ENV !== "production") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.VERCEL) return;

  const { startSheetSyncSchedule } = await import("@/lib/integrations/sheet-sync-schedule");
  startSheetSyncSchedule();
}
