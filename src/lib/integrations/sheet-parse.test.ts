import { describe, expect, it } from "vitest";
import { extractRows, normalizeName, parseCsv, planStatusSync, titleKey, type SyncProject } from "./sheet-parse";

const proj = (id: string, name: string, sheetSyncedStatus: string | null = null): SyncProject => ({
  id,
  name,
  currentStatus: null,
  sheetSyncedStatus,
});

// Real rows that stayed "unmatched" / "ambiguous" in the production sync log (2026-11-16).
describe("planStatusSync", () => {
  it("matches a sheet title to an app name that carries the type word", () => {
    const r = planStatusSync([{ name: "“Лола” платформаси", status: "Тестда" }], [proj("1", "Lola platformasi")]);
    expect(r.plans).toEqual([{ id: "1", name: "Lola platformasi", from: null, to: "Тестда" }]);
    expect(r.unmatched).toEqual([]);
  });

  it("keeps exact matches first and does not fall back when one exists", () => {
    const r = planStatusSync([{ name: "«Тойи» Бадиий фильм", status: "Монтаж" }], [proj("1", "Toyi"), proj("2", "Toyi filmi")]);
    expect(r.plans.map((p) => p.id)).toEqual(["1"]);
  });

  it("never maps a title onto a longer, different project name", () => {
    const r = planStatusSync(
      [
        { name: "“Дала” платформаси", status: "A" },
        { name: "“Дала экспедицияси” ва ҳужжатли фильми", status: "B" },
      ],
      [proj("1", "Dala platformasi"), proj("2", "Dala ekspeditsiyasi hujjatli filmi")],
    );
    expect(r.plans.map((p) => [p.id, p.to])).toEqual([["1", "A"], ["2", "B"]]);
  });

  it("collapses duplicated sheet rows that carry the same status", () => {
    const r = planStatusSync(
      [
        { name: "“Тик-так” мултфильм", status: "Сценарий" },
        { name: "“Тик-так” мултфильм", status: "Сценарий" },
      ],
      [proj("1", "Tik-tak")],
    );
    expect(r.plans).toHaveLength(1);
    expect(r.ambiguous).toEqual([]);
  });

  it("joins several rows of one project into paragraphs, labelled by their part", () => {
    const r = planStatusSync(
      [
        { name: "“Қамар”\n1-cон (5 та сюжет)", status: "Смета тасдиқланди" },
        { name: "“Қамар”\n2-cон (5 та сюжет)", status: "Сценарий ёзилмоқда" },
        { name: "“Қамар”\n3,4,5-cон (5 тадан сюжет)", status: "Режалаштирилган" },
      ],
      [proj("1", "Qamar")],
    );
    expect(r.plans).toHaveLength(1);
    expect(r.plans[0].to).toBe(
      "1-cон (5 та сюжет): Смета тасдиқланди\n\n2-cон (5 та сюжет): Сценарий ёзилмоқда\n\n3,4,5-cон (5 тадан сюжет): Режалаштирилган",
    );
    expect(r.ambiguous).toEqual([]);
  });

  it("uses the project type to pick the animated one of two same-named projects", () => {
    const r = planStatusSync(
      [{ name: "“Тик-так” мултфильм", status: "A" }],
      [{ ...proj("1", "Tik-tak"), typeCode: "book" }, { ...proj("2", "Tik-tak"), typeCode: "multserial" }],
    );
    expect(r.plans.map((p) => p.id)).toEqual(["2"]);
  });

  it("force mode no longer overwrites a manual edit without evidence the sheet is newer", () => {
    const edited = { ...proj("1", "Toyi", "Монтаж"), currentStatus: "Qölda yozilgan izoh" };
    expect(planStatusSync([{ name: "Toyi", status: "Монтаж" }], [edited]).plans).toEqual([]);
    const forced = planStatusSync([{ name: "Toyi", status: "Монтаж" }], [edited], { force: true });
    expect(forced.plans).toEqual([]);
    expect(forced.kept.map((k) => k.id)).toEqual(["1"]);
  });

  it("force mode takes the sheet when its written date is newer than the manual edit", () => {
    const edited = {
      ...proj("1", "Toyi", "Монтаж (17.11)"),
      currentStatus: "Qölda yozilgan izoh",
      manualAt: new Date("2026-11-10T09:00:00Z"),
    };
    const r = planStatusSync([{ name: "Toyi", status: "Монтаж (17.11)" }], [edited], {
      force: true,
      now: new Date("2026-11-17T09:00:00Z"),
    });
    expect(r.plans.map((p) => p.to)).toEqual(["Монтаж (17.11)"]);
  });

  it("a sheet change wins over an older manual edit", () => {
    const edited = { ...proj("1", "Toyi", "Ssenariy"), currentStatus: "Qölda", manualAt: new Date("2026-11-15T09:00:00Z") };
    const r = planStatusSync([{ name: "Toyi", status: "Montaj boshlandi" }], [edited], { now: new Date("2026-11-17T09:00:00Z") });
    expect(r.plans.map((p) => p.to)).toEqual(["Montaj boshlandi"]);
    expect(r.kept).toEqual([]);
  });

  it("a sheet change that carries an older date than the manual edit does not win", () => {
    const edited = { ...proj("1", "Toyi", "Ssenariy"), currentStatus: "Ovoz yozildi", manualAt: new Date("2026-11-15T09:00:00Z") };
    const r = planStatusSync([{ name: "Toyi", status: "Ssenariy tasdiqlandi (03.09)" }], [edited], {
      now: new Date("2026-11-17T09:00:00Z"),
    });
    expect(r.plans).toEqual([]);
    expect(r.kept).toEqual([{ id: "1", name: "Toyi", sheetText: "Ssenariy tasdiqlandi (03.09)" }]);
  });

  it("refuses to guess when the title fits several projects", () => {
    const r = planStatusSync(
      [{ name: "“Меҳрландия” мультфильми дубляжи (таржима)", status: "A" }],
      [proj("1", "Mehrlandiya multfilmi"), proj("2", "Mehrlandiya dublyaji")],
    );
    expect(r.plans).toEqual([]);
    expect(r.ambiguous).toEqual([{ name: "“Меҳрландия” мультфильми дубляжи (таржима)", count: 2 }]);
  });

  it("skips projects whose sheet text did not change since the last sync", () => {
    const r = planStatusSync([{ name: "Toyi", status: "Монтаж" }], [proj("1", "Toyi", "Монтаж")]);
    expect(r.plans).toEqual([]);
    expect(r.unchanged).toBe(1);
  });

  it("reports rows that fit no project", () => {
    const r = planStatusSync([{ name: '"Янги подкаст"', status: "A" }], [proj("1", "Toyi")]);
    expect(r.unmatched).toEqual(['"Янги подкаст"']);
  });
});

describe("titleKey", () => {
  it("drops type words on both alphabets", () => {
    expect(titleKey("“Лола” платформаси")).toBe("lola");
    expect(titleKey("Lola platformasi")).toBe("lola");
    expect(titleKey("Bahor kitobi")).toBe(titleKey("“Баҳор китоби” китоби"));
  });

  it("falls back to the full skeleton when the name is only type words", () => {
    expect(titleKey("Kitob")).toBe("kitob");
  });

  it("matches oʻ spellings to the Cyrillic ў", () => {
    expect(normalizeName("Qizil Doʻppi")).toBe(normalizeName("“Қизил Дўппи”"));
  });
});

describe("planStatusSync type tie-break", () => {
  it("picks the project of the same type when one title fits several", () => {
    const r = planStatusSync(
      [{ name: "“Кўк-барг берар дарс” Мультсериал", status: "A" }],
      [proj("1", "«Koʻk-barg berar dars» multserial"), proj("2", "«Koʻk-barg berar dars» kitobi")],
    );
    expect(r.plans.map((p) => p.id)).toEqual(["1"]);
    expect(r.ambiguous).toEqual([]);
  });

  it("stays ambiguous when the type does not tell them apart", () => {
    const r = planStatusSync(
      [{ name: "“Тик-так” мултфильм", status: "A" }],
      [proj("1", "Tik-tak"), proj("2", "«Tik-tak»")],
    );
    expect(r.plans).toEqual([]);
    expect(r.ambiguous).toEqual([{ name: "“Тик-так” мултфильм", count: 2 }]);
  });
});

// Pure Google-Sheets CSV report parser (its own header calls it a "SOF modul").
// Covers the RFC-4180 quoting rules, the cross-alphabet name skeleton and the
// flexible header detection.

describe("parseCsv", () => {
  it("returns no rows for empty input", () => {
    expect(parseCsv("")).toEqual([]);
  });

  it("splits plain comma-separated rows", () => {
    expect(parseCsv("a,b,c")).toEqual([["a", "b", "c"]]);
    expect(parseCsv("a,b\nc,d")).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
  });

  it("keeps commas and newlines inside quoted fields", () => {
    expect(parseCsv('"a,b",c')).toEqual([["a,b", "c"]]);
    expect(parseCsv('"a\nb",c')).toEqual([["a\nb", "c"]]);
  });

  it('unescapes doubled quotes ("" -> ")', () => {
    expect(parseCsv('"a""b"')).toEqual([['a"b']]);
  });

  it("normalises CRLF / CR line endings and drops a trailing newline", () => {
    expect(parseCsv("a\r\nb")).toEqual([["a"], ["b"]]);
    expect(parseCsv("a\rb")).toEqual([["a"], ["b"]]);
    expect(parseCsv("a\n")).toEqual([["a"]]);
  });
});

describe("normalizeName", () => {
  it("returns an empty skeleton for empty input", () => {
    expect(normalizeName("")).toBe("");
  });

  it("extracts the quoted title and strips the descriptor", () => {
    expect(normalizeName("«Тойи» Бадиий фильм")).toBe("toi");
  });

  it("maps Cyrillic and Latin spellings of the same name to one skeleton", () => {
    expect(normalizeName("Orzu-havas")).toBe(normalizeName("Орзу-ҳавас"));
    expect(normalizeName("Orzu-havas")).toBe("orzuhavas");
  });

  it("keeps ў/oʻ distinct from о/o (the documented «Тўр» vs «Тор» guard)", () => {
    expect(normalizeName("Тўр")).toBe("twr");
    expect(normalizeName("Тор")).toBe("tor");
    expect(normalizeName("Тўр")).not.toBe(normalizeName("Тор"));
  });
});

describe("extractRows", () => {
  it("returns nothing when there is no header or no rows", () => {
    expect(extractRows([])).toEqual([]);
    expect(extractRows([["foo", "bar", "baz"]])).toEqual([]);
  });

  it("finds the name/status columns from a bilingual header and extracts data rows", () => {
    const grid = [
      ["#", "Лойиҳа номи", "Лойиҳа ҳолати"],
      ["1", "Dala hovli", "Yakunlandi"],
      ["2", "Qora kecha", "Jarayonda"],
    ];
    expect(extractRows(grid)).toEqual([
      { name: "Dala hovli", status: "Yakunlandi" },
      { name: "Qora kecha", status: "Jarayonda" },
    ]);
  });

  it("skips subtotal/numeric rows and rows with an empty cell", () => {
    const grid = [
      ["#", "Loyiha nomi", "Loyiha holati"],
      ["1", "Dala hovli", "Yakunlandi"],
      ["", "25", "100%"], // numeric 'name' -> subtotal, skipped
      ["3", "Yangi loyiha", ""], // empty status, skipped
    ];
    expect(extractRows(grid)).toEqual([{ name: "Dala hovli", status: "Yakunlandi" }]);
  });
});
