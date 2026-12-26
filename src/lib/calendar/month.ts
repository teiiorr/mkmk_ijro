import { addDays, todayTashkent } from "@/lib/my-work/buckets";

// Oylik kalendar uçun sof yordamçilar: server sahifalari ham, brauzerdagi körinişlar ham
// bir xil kunlar töri va bir xil lokallaşgan nomlardan foydalanadi.

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

// Ilova tili → Intl uçun BCP-47 yorliği (hafta/oy nomlari xabarlar faylida saqlanmaydi).
const BCP47: Record<string, string> = { "uz-latn": "uz-Latn", oz: "uz-Latn", "uz-cyrl": "uz-Cyrl", ru: "ru" };
const bcp47 = (locale: string) => BCP47[locale] ?? "uz-Latn";

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
/** 0 = Dushanba … 6 = Yakshanba. */
const weekdayMon = (iso: string) => (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;

export function currentMonth(): string {
  return todayTashkent().slice(0, 7);
}

/** `?month=YYYY-MM` qiymati; notöğri bölsa joriy oy. */
export function parseMonth(raw: unknown): string {
  return typeof raw === "string" && MONTH_RE.test(raw) ? raw : currentMonth();
}

export function shiftMonth(month: string, delta: number): string {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Oyning töla haftalari (Dushanbadan): qöşni oylarning çetki kunlari ham kiradi. */
export function monthDays(month: string): { days: string[]; from: string; to: string } {
  const first = `${month}-01`;
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const from = addDays(first, -weekdayMon(first));
  const to = addDays(last, 6 - weekdayMon(last));
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return { days, from, to };
}

export function monthTitle(locale: string, month: string): string {
  const name = new Intl.DateTimeFormat(bcp47(locale), { month: "long", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
  return `${cap(name)} ${month.slice(0, 4)}`;
}

export function weekdayHeaders(locale: string): string[] {
  const f = new Intl.DateTimeFormat(bcp47(locale), { weekday: "short", timeZone: "UTC" });
  // 2024-01-01 Dushanba edi: undan 7 kun.
  return Array.from({ length: 7 }, (_, i) => cap(f.format(new Date(Date.UTC(2024, 0, 1 + i)))));
}

export function weekdayLong(locale: string, iso: string): string {
  return cap(new Intl.DateTimeFormat(bcp47(locale), { weekday: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)));
}

/** Muddat (timestamptz) qaysi Toshkent kuniga tuşadi. */
export function tashkentDay(d: Date | string): string {
  return todayTashkent(new Date(d));
}
