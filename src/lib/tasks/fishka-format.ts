// "Fishka" (rezolyutsiya varağı) matnlari uçun sof yordamçilar: nom, sana, hujjat kodi.
// Varaq namunasi: "Rezolyutsiya_2026-yil_26-oktabr_kun_621-son.pdf"ning birinçi sahifasi.

/**
 * Fishka qöşiladigan PDF'ning eng katta hajmi. Butun fayl serverda xotirada qayta yiğiladi,
 * şuning uçun oddiy biriktirişnikidan kiçik: server xotirasini Postgres bilan bölişadi.
 * Brauzer ham şu çegarani oldindan tekşiradi.
 */
export const FISHKA_MAX_BYTES = 30 * 1024 * 1024;

/**
 * Fishka seriyalari: har birining öz raqamlaşi bor. "xat" — xatlar, "xdfu" —
 * Xizmat Davomida Foydalanish Uçun materiallar.
 */
export type FishkaSeries = "xat" | "xdfu";
export const FISHKA_SERIES: readonly FishkaSeries[] = ["xat", "xdfu"];
export const FISHKA_SERIES_START: Record<FishkaSeries, number> = { xat: 1, xdfu: 1 };

/**
 * Topşiriq turi böyiça fishka seriyasi; fishka qöşilmaydigan turlarda null. Tur erkin matn:
 * registr, bösh joy va yozuv (lotin/kirill) farq qilmaydi.
 */
export function fishkaSeries(taskType: string | null | undefined): FishkaSeries | null {
  const v = (taskType ?? "").trim().toLowerCase();
  if (v === "xat" || v === "хат") return "xat";
  if (v === "xdfu" || v === "хдфу") return "xdfu";
  return null;
}

// Lavozimlar katta-kiçikligi: direktor yuqorida (schema.ts dagi POSITIONS tartibi bilan bir xil).
const RANK = ["direktor", "orinbosar", "koordinator", "bolim_boshligi", "bosh_mutaxassis", "yetakchi_mutaxassis", "mutaxassis", "hr"];

/**
 * Fishkadagi ijroçilar tartibi: lavozimi yuqori bölgan yuqorida. Asosiy ijroçi (qalin, tagiga
 * çizilgan) öz lavozimi örnida turadi; lavozimi teng bölsa — u birinçi, keyin biriktirilgan tartib.
 */
export function orderAddressees(
  people: readonly { id: string; fullName: string; position: string }[],
  mainId: string | null,
): { name: string; main: boolean }[] {
  const rank = (p: string) => {
    const i = RANK.indexOf(p);
    return i === -1 ? RANK.length : i;
  };
  return people
    .map((p, i) => ({ p, i }))
    .sort((a, b) => rank(a.p.position) - rank(b.p.position) || Number(b.p.id === mainId) - Number(a.p.id === mainId) || a.i - b.i)
    .map(({ p }) => ({ name: resolutionName(p.fullName), main: p.id === mainId }));
}

const UZ_MONTHS = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr",
];

/** "2026-11-09" → "2026-yil 9-noyabr" (namunadagidek, kun boşida nol yöq). */
export function uzDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${y}-yil ${d}-${UZ_MONTHS[m - 1]}`;
}

/** Söz boşidagi birinçi harf (Gʻayrat → G). Harf topilmasa böş. */
function initial(word: string): string {
  const m = word.match(/\p{L}/u);
  return m ? m[0].toUpperCase() : "";
}

/**
 * Bazadagi "Familiya Ism Otaismi" → rezolyutsiyadagi "I.O.Familiya" (namunada
 * "G.A.Aliyev"). Otaismi bölmasa "I.Familiya"; bitta söz bölsa özi.
 */
export function resolutionName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] ?? "";
  const [surname, ...rest] = parts;
  const initials = rest
    .slice(0, 2)
    .map(initial)
    .filter(Boolean)
    .map((c) => `${c}.`)
    .join("");
  return `${initials}${withUzbekApostrophe(surname)}`;
}

/**
 * Bazada "Gʻaybullayev" köpinça klaviaturadagi apostrof bilan ("G'aybullayev") yozilgan.
 * Rasmiy hujjatda oʻ/gʻ belgisi ʻ (U+02BB) bölişi kerak, namunada ham şunday.
 */
function withUzbekApostrophe(word: string): string {
  return word.replace(/([OoGg])['`‘’ʼ]/g, "$1ʻ");
}

/** Hujjat kodi: "RC" + 8 raqam. `digits` sinov uçun beriladi, aks holda tasodifiy. */
export function resolutionCode(digits?: string): string {
  const d = digits ?? Array.from({ length: 8 }, () => Math.floor(Math.random() * 10)).join("");
  return `RC${d}`;
}

/** Röyxat va kalendarlardagi fishka yorlığı: "Fishka №765" yoki "XDFU №34". */
export function fishkaLabel(
  t: (key: "tasks.fishka.tagNumber" | "tasks.fishka.tagNumberXdfu", values: { number: number }) => string,
  series: string | null | undefined,
  number: number,
): string {
  return series === "xdfu" ? t("tasks.fishka.tagNumberXdfu", { number }) : t("tasks.fishka.tagNumber", { number });
}
