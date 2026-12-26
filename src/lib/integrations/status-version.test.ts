import { describe, expect, it } from "vitest";
import { extractDates, newerVersion } from "./status-version";

const TODAY = "2026-11-17";

describe("extractDates", () => {
  it("reads full and short dates, including the sheet's (dd.mm) habit", () => {
    expect(extractDates("Smeta tasdiqlandi (03.09)", TODAY)).toEqual(["2026-09-03"]);
    expect(extractDates("12.11.2026 da topshirildi", TODAY)).toEqual(["2026-11-12"]);
    expect(extractDates("3.10.26 gacha", TODAY)).toEqual(["2026-10-03"]);
  });

  it("does not take amounts or invalid days for dates", () => {
    expect(extractDates("Byudjet 2.5 mln, 1.2 qism", TODAY)).toEqual([]);
    expect(extractDates("31.02 sanasi", TODAY)).toEqual([]);
  });

  it("puts a far-future day/month into the previous year", () => {
    expect(extractDates("(20.12)", TODAY)).toEqual(["2025-12-20"]);
  });
});

describe("newerVersion", () => {
  const at = (iso: string) => new Date(iso);
  it("prefers the later day", () => {
    expect(newerVersion({ text: "x", at: at("2026-11-15T09:00:00Z") }, { text: "Montaj (03.09)", at: null }, TODAY)).toBe("manual");
    expect(newerVersion({ text: "x", at: at("2026-11-01T09:00:00Z") }, { text: "Montaj (10.11)", at: null }, TODAY)).toBe("sheet");
  });

  it("uses exact times on the same day, otherwise keeps the manual text", () => {
    const manual = { text: "x", at: at("2026-11-17T05:00:00Z") };
    expect(newerVersion(manual, { text: "y", at: at("2026-11-17T06:00:00Z") }, TODAY)).toBe("sheet");
    expect(newerVersion(manual, { text: "y (17.11)", at: null }, TODAY)).toBe("manual");
  });

  it("returns null when one side has no date at all", () => {
    expect(newerVersion({ text: "x", at: null }, { text: "y (10.11)", at: null }, TODAY)).toBeNull();
  });
});
