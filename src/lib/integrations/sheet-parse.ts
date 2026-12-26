// Google Sheets CSV hisobotini tahlil qiluvchi SOF modul (I/O, DB, server-only
// yöq) — şu bois uni alohida test qilib köriş mumkin. sheet-status.ts şu yerdan
// import qiladi.

import { newerVersion, tashkentDay } from "./status-version";

export type SheetRow = { name: string; status: string };

// --- RFC 4180 CSV tahlilçisi: qöştirnoq içidagi vergul va yangi qatorlarni toğri
// hisobga oladi (holat va mas'ul kataklarida vergul/yangi qator uçraydi). ---
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const s = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; } // "" → qöştirnoq
        else inQuotes = false;
      } else field += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

// --- Kirill → lotin skeleti: ikkala alifboni ham bir xil ASCII "skelet"ga
// keltiradi, şunda "Орзу-ҳавас" va "Orzu-havas" bir xil kalitga tuşadi. ---
// ў va ғ ni oddiy o/g dan AYRIB saqlaymiz (ў→"w", ғ→"gg"): aks holda «Тўр» va
// «Тор» bir xil skeletга tuşib, boşqa loyihaning holati notoğri yozilardi.
const CYR2LAT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", ғ: "gg", д: "d", е: "e", ё: "yo", ж: "j", з: "z",
  и: "i", й: "y", к: "k", қ: "q", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ў: "w", ф: "f", х: "x", ҳ: "h", ц: "ts", ч: "ch", ш: "sh",
  щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
};

function cyrToLat(s: string): string {
  let out = "";
  for (const ch of s) {
    const low = ch.toLowerCase();
    out += Object.prototype.hasOwnProperty.call(CYR2LAT, low) ? CYR2LAT[low] : ch;
  }
  return out;
}

const squash = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

// Qöştirnoq içidagi sarlavha: «Тойи» Бадиий фильм → Тойи. Qöştirnoq bölmasa, butun nom.
const QUOTED = /["“”«»„‟]([^"“”«»„‟]+)["“”«»„‟]/;
function titlePart(raw: string): string {
  const s = raw.trim();
  const m = s.match(QUOTED);
  return m && m[1].trim() ? m[1] : s;
}

// ‘ (U+2018) ataylab yöq: uni qöşganda prod'dagi ikki «Ko'k-barg» loyihasi bir xil
// kalitga tuşib, işlab turgan moslik buzildi (2026-11-16).
const O_APOS = /o[ʻʼ'`’]/g;
const G_APOS = /g[ʻʼ'`’]/g;

/** Nomni alifbodan qat'i nazar bir xil lotin söz-skeletlariga ajratadi. */
function skeletonWords(raw: string): string[] {
  let s = raw.toLowerCase();
  // Lotin tarafidagi oʻ/gʻ digraflarini kirilldagi ў/ғ bilan bir xil belgiga
  // keltiramiz (w / gg), toki apostrof olib taşlanganda o/g bilan qöşilib
  // ketmasin. Kirill ў→"w", ғ→"gg" (CYR2LAT).
  s = s.replace(O_APOS, "w").replace(G_APOS, "gg");
  s = cyrToLat(s);
  // Skriptlararo bir xillik: y-glide (ye/ya/yo/yu) unlisi va ц/ts farqini
  // yöqotamiz — «Ер»/"Yer", «Акция»/"Aksiya" bir xil skeletga tuşsin.
  s = s.replace(/y(?=[aeiou])/g, "").replace(/ts/g, "s");
  return s.split(/[^a-z0-9]+/).filter(Boolean);
}

/**
 * Nomni moslaştiriş uçun barqaror skeletga aylantiradi: qöştirnoq içidagi
 * sarlavhani ajratadi (masalan «Тойи» Бадиий фильм → «Тойи»), kirillni lotinga
 * ögiradi, kiçik harf, harf-raqamdan boşqasini olib taşlaydi. Böşda böş kalit.
 */
export function normalizeName(raw: string): string {
  if (!raw) return "";
  return skeletonWords(titlePart(raw)).join("");
}

// Loyiha turini bildiradigan sözlar (asosiy şakl). Varaqda tur odatda qöştirnoqdan
// taşqarida (“Лола” платформаси), ilovada esa nomning bir qismi (Lola platformasi).
const TYPE_BASES = new Set(
  [
    "платформа", "китоб", "мультфильм", "мултфильм", "мультсериал", "мултсериал", "фильм",
    "сериал", "анимацион", "анимация", "бадиий", "ҳужжатли", "дубляж", "таржима", "лойиҳа",
    "platforma", "kitob", "multfilm", "multserial", "film", "serial", "animatsion", "animatsiya",
    "badiiy", "hujjatli", "dublyaj", "tarjima", "loyiha",
  ].flatMap(skeletonWords),
);

/** Tur sözining asosiy şakli: kitobi → kitob, platformasi → platforma. Tur bölmasa null. */
function typeBase(w: string): string | null {
  if (TYPE_BASES.has(w)) return w;
  if (w.endsWith("si") && TYPE_BASES.has(w.slice(0, -2))) return w.slice(0, -2);
  if (w.endsWith("i") && TYPE_BASES.has(w.slice(0, -1))) return w.slice(0, -1);
  return null;
}

/** Butun nomdagi (qöştirnoqdan taşqaridagilar ham) tur sözlari. */
function typesOf(raw: string): Set<string> {
  return new Set(skeletonWords(raw).map(typeBase).filter((t): t is string => t !== null));
}

/** Tur sözlarisiz skelet. Nom faqat tur sözlaridan iborat bölsa, oddiy skelet qaytadi. */
export function titleKey(raw: string): string {
  if (!raw) return "";
  const words = skeletonWords(titlePart(raw));
  const core = words.filter((w) => typeBase(w) === null);
  return (core.length ? core : words).join("");
}

// Varaqdagi tur sözi qaysi loyiha turlariga (project_types.code) tögri keladi.
// Nomi bir xil ikki loyihani ajratiş uçun: “Тик-так” мултфильм → animatsion loyiha.
const TYPE_CODES = new Map<string, string[]>(
  (
    [
      ["multfilm", ["multserial", "anime_film"]],
      ["multserial", ["multserial"]],
      ["animatsion", ["multserial", "anime_film"]],
      ["animatsiya", ["multserial", "anime_film"]],
      ["kitob", ["book"]],
      ["film", ["feature_film", "short_film", "anime_film"]],
      ["badiiy", ["feature_film", "short_film"]],
      ["serial", ["serial"]],
      ["platforma", ["digital_game"]],
      ["dublyaj", ["dubbing"]],
      ["tarjima", ["dubbing"]],
      ["hujjatli", ["feature_film", "short_film", "tv_show"]],
    ] as const
  ).map(([word, codes]) => [skeletonWords(word)[0], [...codes]]),
);

/**
 * Bir nomga bir neça loyiha mos kelsa, varaq qatoridagi turga qarab bittasini
 * tanlaydi: avval loyiha nomidagi tur sözi («Ko'k-barg» multserial va kitob), keyin
 * loyihaning turi (project_types). Tur yordam bermasa, röyxat özgarmaydi va qator
 * ambiguous bölib qoladi.
 */
function narrowByType(cands: SyncProject[], sheetName: string): SyncProject[] {
  if (cands.length <= 1) return cands;
  const want = typesOf(sheetName);
  if (want.size === 0) return cands;
  const byName = cands.filter((p) => [...typesOf(p.name)].some((t) => want.has(t)));
  if (byName.length === 1) return byName;
  const pool = byName.length > 0 ? byName : cands;
  const codes = new Set([...want].flatMap((t) => TYPE_CODES.get(t) ?? []));
  const byCode = pool.filter((p) => p.typeCode != null && codes.has(p.typeCode));
  return byCode.length > 0 ? byCode : pool;
}

/** Qöştirnoqdan taşqaridagi qism: “Қамар” 1-сон (5 та сюжет) → 1-сон (5 та сюжет). */
function rowLabel(raw: string): string {
  return raw.replace(QUOTED, " ").replace(/\s+/g, " ").trim();
}

export type SyncProject = {
  id: string;
  name: string;
  currentStatus: string | null;
  sheetSyncedStatus: string | null;
  /** project_types.code; turi belgilanmagan eski loyihalarda null. */
  typeCode?: string | null;
  /** Joriy matn "Joriy holat" kartasi orqali qölda saqlangan vaqt (bölsa). */
  manualAt?: Date | null;
};
export type SyncPlan = {
  plans: { id: string; name: string; from: string | null; to: string }[];
  /** Qölda yozilgani dolzarbroq: matn qoladi, faqat varaqning yangi matni eslab qolinadi. */
  kept: { id: string; name: string; sheetText: string }[];
  unchanged: number;
  ambiguous: { name: string; count: number }[]; // bir neça loyihaga mos keldi
  unmatched: string[]; // heç bir loyihaga mos kelmadi
};

/**
 * Varaq qatorlarini loyihalarga moslaydi. Xavfsizlik tamoyili: qator FAQAT aniq bitta
 * loyihaga tuşsagina yoziladi, aks holda taxmin qilinmaydi.
 * Har qator alohida: 1) aniq skelet; 2) topilmasa, tur sözlarisiz skelet; bir neça
 * nomzod bölsa, tur böyiça tanlanadi. Bir loyihaga tuşgan bir neça qator (masalan
 * «Қамар» 1-сон, 2-сон, 3-5-сон) har biri yangi abzatsdan bitta matnga birlaşadi.
 *
 * force=false: varaq matni oxirgi sinxrondan beri özgargan loyihalargina köriladi.
 * force=true: joriy holati varaqdan farq qiladigan har bir loyiha köriladi.
 *
 * Ikkala holatda ham ilova içida qölda özgartirilgan matn bilan varaq "raqobatlaşadi":
 * dolzarbrog'i yutadi (status-version.ts, newerVersion). Varaqning yangi matni sinxron uni
 * körgan paytda (now) özgargan hisoblanadi, lekin matnda sana yozilgan bölsa, öşa sana.
 */
export function planStatusSync(
  rows: SheetRow[],
  projects: SyncProject[],
  opts: { force?: boolean; now?: Date } = {},
): SyncPlan {
  const now = opts.now ?? new Date();
  const today = tashkentDay(now);
  const index = (key: (s: string) => string) => {
    const m = new Map<string, SyncProject[]>();
    for (const p of projects) {
      const k = key(p.name);
      if (k) (m.get(k) ?? m.set(k, []).get(k)!).push(p);
    }
    return m;
  };
  const byExact = index(normalizeName);
  const byTitle = index(titleKey);

  const out: SyncPlan = { plans: [], kept: [], unchanged: 0, ambiguous: [], unmatched: [] };
  const reported = new Set<string>();
  const claims = new Map<string, { project: SyncProject; rows: SheetRow[] }>();

  for (const r of rows) {
    const key = normalizeName(r.name);
    if (!key || !r.status.trim()) continue; // böş holat bilan üstiga yozmaymiz
    let matches = narrowByType(byExact.get(key) ?? [], r.name);
    if (matches.length === 0) {
      const tk = titleKey(r.name);
      matches = narrowByType((tk && byTitle.get(tk)) || [], r.name);
    }
    const name = r.name.trim();
    if (matches.length !== 1) {
      if (reported.has(name)) continue;
      reported.add(name);
      if (matches.length === 0) out.unmatched.push(name);
      else out.ambiguous.push({ name, count: matches.length });
      continue;
    }
    const p = matches[0];
    const c = claims.get(p.id) ?? claims.set(p.id, { project: p, rows: [] }).get(p.id)!;
    c.rows.push(r);
  }

  for (const { project: p, rows: rs } of claims.values()) {
    // Bir xil matnli takroriy qatorlar bitta deb olinadi, tartib varaqdagidek.
    const parts: { label: string; status: string }[] = [];
    for (const r of rs) {
      const status = r.status.trim();
      if (!parts.some((x) => x.status === status)) parts.push({ label: rowLabel(r.name), status });
    }
    const labelled = new Set(parts.map((x) => x.label)).size > 1;
    const text = parts.map((x) => (labelled && x.label ? `${x.label}: ${x.status}` : x.status)).join("\n\n");

    const sheetUnchanged = p.sheetSyncedStatus !== null && p.sheetSyncedStatus === text;
    const upToDate = opts.force ? p.currentStatus === text && sheetUnchanged : sheetUnchanged;
    if (upToDate) { out.unchanged++; continue; }

    // Ilova içida qölda özgartirilgan: joriy matn varaq oxirgi yozganidan ham, yangisidan ham farq qiladi.
    const current = p.currentStatus ?? "";
    const manualEdited =
      squash(current) !== "" && squash(current) !== squash(p.sheetSyncedStatus) && squash(current) !== squash(text);
    if (manualEdited) {
      const winner = newerVersion(
        { text: current, at: p.manualAt ?? null },
        // Varaq matni özgarmagan bölsa (faqat force), uni qaçon körganimiz nomalum: matndagi sana hal qiladi.
        { text, at: sheetUnchanged ? null : now },
        today,
      );
      // force rejimida dalil yöq bölsa ham qölda yozilgani qoladi.
      if (winner === "manual" || (winner === null && opts.force)) {
        out.kept.push({ id: p.id, name: p.name, sheetText: text });
        continue;
      }
    }
    out.plans.push({ id: p.id, name: p.name, from: p.currentStatus ?? null, to: text });
  }
  return out;
}

/**
 * CSV panjarasidan (name, status) juftliklarini ajratib oladi. Ustun indekslari
 * har bölimning sarlavha qatoridan ("Лойиҳа номи" + "Лойиҳа ҳолати") moslaşuvçan
 * aniqlanadi — bölimlar orasida ustunlar surilsa ham işlaydi.
 */
// Sarlavha kataklarini QAT'IY tanib olamiz: nom uçun "лойиҳа"+"ном", holat uçun
// "лойиҳа"+"ҳолат" birga bölişi şart. Şu tariqa «Студия номи» yoki «Молиявий
// ҳолати» kabi ustunlar noörin tanlanmaydi (aks holda kelajakda ustun qöşilsa
// holat notoğri ustundan öqilib, hammasi buzilardi).
const isNameHeader = (c: string) => /лойиҳа|loyiha/i.test(c) && /ном|nom/i.test(c);
const isStatusHeader = (c: string) => /лойиҳа|loyiha/i.test(c) && /ҳолат|холат|holat/i.test(c);

export function extractRows(grid: string[][]): SheetRow[] {
  const out: SheetRow[] = [];
  let nameCol = -1;
  let statusCol = -1;
  for (const row of grid) {
    const cells = row.map((c) => (c ?? "").trim());
    const hName = cells.findIndex(isNameHeader);
    const hStatus = cells.findIndex(isStatusHeader);
    // Ikkalasi ham topilsa VA ular boşqa-boşqa ustun bölsa → sarlavha qatori.
    if (hName !== -1 && hStatus !== -1 && hName !== hStatus) { nameCol = hName; statusCol = hStatus; continue; }
    if (nameCol === -1 || statusCol === -1) continue;
    const name = cells[nameCol] ?? "";
    const status = cells[statusCol] ?? "";
    if (!name || !status) continue;
    if (!/[A-Za-zА-Яа-яЁёҲҳҚқҒғЎў]/.test(name)) continue; // raqamli/subtotal qatorlarni öтказамиз
    out.push({ name, status });
  }
  return out;
}
