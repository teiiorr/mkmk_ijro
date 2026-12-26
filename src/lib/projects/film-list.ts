/**
 * Filmlar röyxati (Word jadvali) dagi yozuvlarni loyiha maydonlariga ajratadi. Jadval ustunlari:
 * T/r, film nomi (rejissyor, studiya, telefon bilan), qisqaça mazmuni va asos, mablağ, jarayon.
 * Bu yerda faqat matn bilan işlanadi: faylni öqiş va bazaga yoziş scripts/import-films.ts da.
 */
export type FilmStudio = { name: string; key: string; phone: string | null; contactPerson: string | null };
export type FilmPerson = { role: "director" | "author"; fullName: string; phone: string | null };
export type Film = {
  section: string;
  typeCode: string;
  name: string;
  people: FilmPerson[];
  studios: FilmStudio[];
  contactPhone: string | null;
  contactNote: string | null;
  description: string | null;
  legalBasis: string | null;
  fundingSource: "state" | "sponsor";
  needed: number | null;
  paid: number | null;
  process: string | null;
  startDate: string | null;
  deadline: string | null;
  /** Hozirgi bosqiç: 0 dan boşlab. Jarayon matnidan taxmin qilinadi, tekşiriş kerak. */
  activeStage: number;
};

/** Hujjatdagi bölim nomi → işlab çiqariş turi. */
const SECTION_TYPES: [RegExp, string][] = [
  [/publitsistik/i, "docudrama"],
  [/hujjatli/i, "documentary"],
  [/animatsion/i, "animation"],
  [/qisqa/i, "short_film"],
  [/rolik/i, "social_video"],
  [/solnoma/i, "newsreel"],
  [/badiiy/i, "feature_film"],
];
export const sectionType = (section: string): string => SECTION_TYPES.find(([pattern]) => pattern.test(section))?.[1] ?? "feature_film";

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const MONTH = MONTHS.join("|");
const QUOTES = /[“”„«»"]/g;
const LEGAL_FORM = /\b(MÇJ|MCHJ|MChJ|DM|XK|NNT|LLC|OOO|AJ)\b/gu;

const squash = (s: string) => s.replace(/\s+/g, " ").trim();
const tidy = (s: string) => squash(s).replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, "");
const iso = (year: number, month: string, day: string) => `${year}-${String(MONTHS.indexOf(month.toLowerCase()) + 1).padStart(2, "0")}-${day.padStart(2, "0")}`;
/** Bir necha paragraf: har biri alohida qator, boşlari tuşib qoladi. */
const paragraphs = (lines: readonly string[]) => lines.map(squash).filter(Boolean).join("\n") || null;

/** «90. 123-45-67», «90 123-45-67» va şu kabilar → «+998 90 123-45-67». */
export function readPhones(text: string): string[] {
  return [...text.matchAll(/(?<!\d)(?:\+?998[\s.-]*)?(\d{2})[\s.-]*(\d{3})[\s.-]*(\d{2})[\s.-]*(\d{2})(?!\d)/g)].map((m) => `+998 ${m[1]} ${m[2]}-${m[3]}-${m[4]}`);
}

/** «10,8 mlrd» → 10 800 000 000. */
function billions(text: string): number | null {
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*mlrd/i);
  return m ? Math.round(Number(m[1].replace(",", ".")) * 1_000_000_000) : null;
}

function studioName(raw: string): string {
  return tidy(raw.replace(QUOTES, "").replace(/\((?:LLC|OOO)\)\s*[–-]?\s*/gi, " "));
}
/** Bir xil studiyani topiş kaliti: huquqiy şakl, qöştirnoq va harf kattaligi hisobga olinmaydi. */
export function studioKey(name: string): string {
  return squash(name.replace(LEGAL_FORM, " ").replace(QUOTES, " ").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " "));
}
/** «Fan Ent Cinema» va «Fan entertainment cinema»: telefoni bir xil va sözlari bir-birining qisqartmasi. */
function sameStudio(a: FilmStudio, b: FilmStudio): boolean {
  if (a.key === b.key) return true;
  if (!a.phone || a.phone !== b.phone) return false;
  const [x, y] = [a.key.split(" "), b.key.split(" ")];
  return x.length === y.length && x.every((word, i) => word.startsWith(y[i]) || y[i].startsWith(word));
}

const PERSON_MARK = /(rejissyorlar|rejissyor|mualliflar|muallif)\s*[:;]?\s*/i;
const PHONE_MARK = /(?:тел|tel)\s*[.:]\s*/i;

function parseNameCell(lines: readonly string[]) {
  const text = lines.map(squash).filter(Boolean).join("\n");
  const [head, phonePart = ""] = splitOnce(text, PHONE_MARK);
  const mark = head.match(PERSON_MARK);
  const name = squash((mark ? head.slice(0, mark.index) : head).replace(QUOTES, ""));
  const credits = mark ? squash(head.slice(mark.index! + mark[0].length)) : "";
  const role: FilmPerson["role"] = mark && /muallif/i.test(mark[1]) ? "author" : "director";

  const quote = credits.search(/[“„«"]/);
  const names = (quote >= 0 ? credits.slice(0, quote) : credits).split(/,|\sva\s/).map(tidy).filter(Boolean);
  const phones = readPhones(phonePart);
  const note = tidy([...phonePart.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]).join(", ")) || null;
  const contactPhone = phones.join(", ") || null;

  // Telefon kimniki ekani qavs içida yozilgan: rejissyorniki, studiya rahbariniki yoki boşqa kişiniki.
  const directorsPhone = !!note && /режисс[её]р/i.test(note);
  const studioContact = note?.match(/студия\s+(?:раҳбари|вакили)\s*[–-]\s*(.+)$|^(.+?)\s+студия\s+(?:раҳбари|вакили)$/i);
  const contactPerson = studioContact ? tidy(studioContact[1] ?? studioContact[2]) : null;

  const people = names.map((fullName, i): FilmPerson => ({ role, fullName, phone: directorsPhone && i === 0 ? (phones.at(-1) ?? null) : null }));
  const studios = (quote >= 0 ? credits.slice(quote).split(/\shamda\s/) : [])
    .map(studioName)
    .filter(Boolean)
    .map((studio): FilmStudio => ({ name: studio, key: studioKey(studio), phone: contactPerson ? (phones[0] ?? null) : null, contactPerson }));
  return { name, people, studios, contactPhone, contactNote: note };
}

function splitOnce(text: string, pattern: RegExp): [string, string?] {
  const m = text.match(pattern);
  return m ? [text.slice(0, m.index), text.slice(m.index! + m[0].length)] : [text];
}

function parseSynopsis(lines: readonly string[]) {
  const [description, legalBasis] = splitOnce(lines.map(squash).filter(Boolean).join("\n"), /\bAsos\s*:\s*/i);
  return { description: paragraphs(description.split("\n")), legalBasis: legalBasis ? squash(legalBasis) : null };
}

function parseMoney(lines: readonly string[]) {
  const text = squash(lines.join(" "));
  if (/homiy/i.test(text)) return { fundingSource: "sponsor" as const, needed: null, paid: null };
  const inside = text.match(/\(([^)]*)\)/)?.[1] ?? "";
  const paid = /ötkazilmagan|oʻtkazilmagan/i.test(inside) ? 0 : /ötkazilgan|oʻtkazilgan/i.test(inside) ? billions(inside) : null;
  return { fundingSource: "state" as const, needed: billions(text.replace(/\([^)]*\)/g, " ")), paid };
}

/** Jarayon matnidan hozirgi bosqiç raqami (0 dan). Bosqiçlar soni şablonga bağliq: 6, 5, 4 yoki 3. */
export function guessStage(process: string, stageCount: number): number {
  const text = process.toLowerCase();
  const last = stageCount - 1;
  const has = (pattern: RegExp) => pattern.test(text);
  const filmed = has(/suratga oliş[^.]*yakunlangan|montaj|\bmtp\b|ovozlaştiriş|dublyaj|xomaki varianti/);
  if (has(/tayyor holatda|körikka taqdim|körik uçun/)) return last;
  if (filmed) return Math.max(0, last - 1);
  const launched = has(/işlab çiqarişga tuşirilgan/);
  if (stageCount === 6) {
    if (has(/rejissyorlik ssenariysi( ham)? qabul qilingan/)) return 2;
    return launched || has(/ssenariy(si)? qabul qilingan/) ? 1 : 0;
  }
  if (stageCount <= 3) return 0;
  return launched || (has(/ssenariy(si)? qabul qilingan/) && !has(/qabul qilinişi/)) ? 1 : 0;
}

/** Hujjat qaysi yilga tegişli: jarayon ustunida eng köp uçraydigan yil. */
export function documentYear(processTexts: readonly string[]): number {
  const count = new Map<number, number>();
  for (const m of processTexts.join(" ").matchAll(/\b(20\d{2})[-\s]*yil/g)) count.set(Number(m[1]), (count.get(Number(m[1])) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? new Date().getFullYear();
}

function parseProcess(lines: readonly string[], year: number, stageCount: number) {
  const process = paragraphs(lines);
  const text = squash(process ?? "");
  const order = text.match(new RegExp(`(20\\d{2})[-\\s]*yil\\s+(\\d{1,2})[-\\s]*(${MONTH})dagi\\s+\\S+\\s+buyruq bilan işlab çiqarişga tuşirilgan`, "i"));
  const due = text.match(new RegExp(`(\\d{1,2})[-\\s]*(${MONTH})ga topşiriladi`, "i"));
  return {
    process,
    startDate: order ? iso(Number(order[1]), order[3], order[2]) : null,
    deadline: due ? iso(year, due[2], due[1]) : null,
    activeStage: guessStage(text, stageCount),
  };
}

/** Jadval qatori: har bir katak paragraflar röyxati. Bitta katakli qator bölim nomi hisoblanadi. */
export type FilmRow = string[][];

/**
 * Butun jadval → filmlar. Sarlavha va "Jami" qatorlari tuşib qoladi, bir xil studiyalar bitta
 * nomga keltiriladi. `stageCount`: tur kodiga köra bosqiçlar soni.
 */
export function parseFilmTable(rows: readonly FilmRow[], stageCount: (typeCode: string) => number): Film[] {
  const year = documentYear(rows.map((r) => squash((r.at(-1) ?? []).join(" "))));
  const studios: FilmStudio[] = [];
  const films: Film[] = [];
  let section = "";
  for (const row of rows) {
    if (row.length < 5) {
      const title = squash(row.flat().join(" "));
      if (/^[IVX]+\s*\./.test(title)) section = tidy(title.replace(/^[IVX]+\s*\.\s*/, ""));
      continue;
    }
    const [, nameCell, synopsisCell, moneyCell, processCell] = row;
    if (!section || !squash(nameCell.join(" "))) continue;
    const typeCode = sectionType(section);
    const credits = parseNameCell(nameCell);
    films.push({
      section,
      typeCode,
      ...credits,
      studios: credits.studios.map((studio) => {
        const known = studios.find((s) => sameStudio(s, studio));
        if (!known) {
          studios.push(studio);
          return studio;
        }
        known.phone ??= studio.phone;
        known.contactPerson ??= studio.contactPerson;
        return known;
      }),
      ...parseSynopsis(synopsisCell),
      ...parseMoney(moneyCell),
      ...parseProcess(processCell, year, stageCount(typeCode)),
    });
  }
  return films;
}
