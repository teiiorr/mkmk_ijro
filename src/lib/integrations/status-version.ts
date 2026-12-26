// "Joriy holat" matnining qaysi versiyasi dolzarbroq: ilovada qölda yozilgani yoki Google Sheet'dagisi.
// Sof modul (DB yöq), şuning uçun alohida test qilinadi.

/** Toşkent kalendar sanasi, YYYY-MM-DD. */
export function tashkentDay(d: Date): string {
  return new Date(d.getTime() + 5 * 3600e3).toISOString().slice(0, 10);
}

const pad = (n: number) => String(n).padStart(2, "0");

function isoOf(day: number, month: number, year: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCMonth() !== month - 1) return null; // 31.02 kabi yöq sana
  return `${year}-${pad(month)}-${pad(day)}`;
}

/**
 * Matndagi sanalar: "12.11.2026", "3.10.26" va yilsiz "(03.09)". Yilsiz sana faqat ikki
 * xonali kun va oy bilan olinadi: "2.5 mln" kabi sonlar sana deb qabul qilinmasin. Yil
 * yozilmagan bölsa, `today` yili; natija bugundan bir haftadan oşiq keyin bölsa, ötgan yil.
 */
export function extractDates(text: string | null | undefined, today: string): string[] {
  if (!text) return [];
  const out: string[] = [];
  const year = Number(today.slice(0, 4));
  const withYear = /(?<![\d.])(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})(?![\d.]*\d)/g;
  for (const m of text.matchAll(withYear)) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    const iso = isoOf(Number(m[1]), Number(m[2]), y);
    if (iso) out.push(iso);
  }
  const noYear = /(?<![\d.])(\d{2})\.(\d{2})(?!\.?\d)/g;
  const limit = new Date(`${today}T00:00:00Z`).getTime() + 7 * 86400e3;
  for (const m of text.matchAll(noYear)) {
    let iso = isoOf(Number(m[1]), Number(m[2]), year);
    if (iso && new Date(`${iso}T00:00:00Z`).getTime() > limit) iso = isoOf(Number(m[1]), Number(m[2]), year - 1);
    if (iso) out.push(iso);
  }
  return out;
}

const latest = (dates: (string | null)[]) =>
  dates.filter((d): d is string => !!d).sort().at(-1) ?? null;

/** Matnning bir versiyasi: matn va özgartirilgan aniq vaqt (nomalum bölsa null). */
export type Version = { text: string | null; at: Date | null };

/** Qölda yozilgan versiya sanasi: saqlangan vaqt, nomalum bölsa matnda yozilgan eng yangi sana. */
export function manualDay(v: Version, today: string): string | null {
  return v.at ? tashkentDay(v.at) : latest(extractDates(v.text, today));
}

/**
 * Varaq versiyasi sanasi: odam varaqda yozgan sana ("(03.09)") birinçi, u yöq bölsa
 * sinxron şu matnni birinçi körgan vaqt.
 */
export function sheetDay(v: Version, today: string): string | null {
  return latest(extractDates(v.text, today)) ?? (v.at ? tashkentDay(v.at) : null);
}

/**
 * Qaysi versiya dolzarbroq (dolzarbrog'i yutadi). Kun böyiça; bir kunda bölsa ikkalasining aniq vaqti böyiça, u ham bölmasa
 * qölda yozilgani qoladi. Sanalardan biri nomalum bölsa null.
 */
export function newerVersion(manual: Version, sheet: Version, today: string): "manual" | "sheet" | null {
  const m = manualDay(manual, today);
  const s = sheetDay(sheet, today);
  if (!m || !s) return null;
  if (m !== s) return m > s ? "manual" : "sheet";
  if (manual.at && sheet.at) return manual.at >= sheet.at ? "manual" : "sheet";
  return "manual";
}
