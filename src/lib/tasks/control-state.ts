/**
 * Topşiriqning nazorat holati. Kalendarlar, röyxatdagi belgi va "Koʻrilmagan" filtri şu bitta
 * qoidadan foydalanadi, ranglar hamma joyda bir xil bölsin.
 *
 * Tartib muhim: bajarilgan va javob yuborilgan topşiriq muddat ötgan bölsa ham qizil emas
 * (navbat ijroçida emas); qolgan oçiq topşiriq muddat ötsa qizil.
 */
export const CONTROL_STATES = ["unseen", "seen", "answered", "done", "overdue"] as const;
export type ControlState = (typeof CONTROL_STATES)[number];

export type ControlInput = {
  status: string;
  deadline: Date | string | null;
  /** Ijroçi (yoki asosiy ijroçi) topşiriqni oçganmi. */
  seen: boolean;
};

export function taskControlState(task: ControlInput, now: Date = new Date()): ControlState {
  if (task.status === "completed") return "done";
  if (task.status === "under_review") return "answered";
  if (task.deadline && new Date(task.deadline).getTime() < now.getTime()) return "overdue";
  return task.seen ? "seen" : "unseen";
}

/** Holat rangi (BIIB tokenlari): kalendar katagi va nuqtasi uçun. */
export const CONTROL_COLOR: Record<ControlState, string> = {
  unseen: "var(--ink)",
  seen: "var(--info)",
  answered: "var(--warning)",
  done: "var(--success)",
  // Status plaşkasidagi qizil bilan bir xil (oq matn uçun yetarli kontrast).
  overdue: "var(--danger-fill)",
};

/**
 * Diqqat talab qiladigan holatlar to'liq böyaladi (qolganlari oç tusda): oçilmagan topşiriq
 * qora, muddati ötgani qizil. Qiymat: böyalgan katakçadagi matn rangi.
 */
export const CONTROL_SOLID_INK: Partial<Record<ControlState, string>> = {
  unseen: "var(--surface)",
  overdue: "#ffffff",
};

/** `Status` komponenti tonlari. */
export const CONTROL_TONE = {
  unseen: "ink",
  seen: "info",
  answered: "warning",
  done: "success",
  overdue: "danger",
} as const satisfies Record<ControlState, string>;
