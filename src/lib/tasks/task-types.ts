// "Topşiriq turi" erkin matn: forma taklif qiladigan boşlanğiç turlar (keyin işlatilganlari qöşiladi).
export const TASK_TYPE_SEEDS = ["Xat", "XDFU", "Buyruq", "Bildirgi", "Majlis bayoni", "Hisobot", "Ogʻzaki topshiriq"];

/** Qisqartmali turlar uçun izoh (taklif röyxatida qiymat yonida körinadi). */
export const TASK_TYPE_HINTS: Record<string, string> = {
  XDFU: "Xizmat davomida foydalanish uchun",
};

/** "Ish turi" kiritilmagan bölsa fishkada yoziladigan ibora (namunadagi matn). */
export const WORK_TYPE_DEFAULT = "Ўрнатилган тартибда ишлаш учун.";

// "Ish turi" röyxatidagi iboralar (rezolyutsiya matnlari, kirillda). Boşqa matn yöq.
export const WORK_TYPE_SEEDS = [
  "Ўрнатилган тартибда кўриб чиқиб ишлаш учун.",
  "Иштирок этиш учун.",
  "Маълумот учун қабул қилинсин.",
  "Раҳбарлик ва ишлаш учун.",
  "Маълумот ва иш жараёнида фойдаланиш учун.",
];

/** "Ish turi" faqat röyxatdan tanlanadi: böş (standart ibora) yoki tayyor iboralardan biri. */
export function isWorkType(v: string | null | undefined): boolean {
  return !v || WORK_TYPE_SEEDS.includes(v);
}

/** Takliflar: avval işlatilganlar, keyin boşlanğiç turlar; takrorsiz (registrga befarq). */
export function mergeTaskTypeSuggestions(used: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of [...used, ...TASK_TYPE_SEEDS]) {
    const k = v.trim().toLowerCase();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(v.trim());
  }
  return out;
}
