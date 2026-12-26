import type { DerivedStatus } from "./progress";

/**
 * Loyiha holatining rangi hamma joyda bitta: koʻk (jarayonda), yashil (yakunlangan),
 * sariq (toʻxtatilgan), neytral (boshlanmagan). `Status` plashkasining tonlari.
 */
export const PROJECT_STATUS_TONE = {
  in_progress: "info",
  completed: "success",
  on_hold: "warning",
  not_started: "neutral",
} as const satisfies Record<DerivedStatus, "info" | "success" | "warning" | "neutral">;

/**
 * Diagrammadagi rang va tartib. Tartib muhim: yonma-yon turgan ranglar rang ajratishi
 * sust koʻzga ham farqli boʻlishi kerak (yashil va sariq yonma-yon kelmaydi).
 */
export const PROJECT_STATUS_CHART: ReadonlyArray<{ key: DerivedStatus; color: string }> = [
  { key: "completed", color: "var(--chart-done)" },
  { key: "in_progress", color: "var(--chart-active)" },
  { key: "on_hold", color: "var(--chart-hold)" },
  { key: "not_started", color: "var(--chart-idle)" },
];
