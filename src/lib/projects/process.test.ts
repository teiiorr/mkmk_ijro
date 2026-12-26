import { describe, expect, it } from "vitest";
import { latestProcessLine, processLines } from "./process";

describe("processLines", () => {
  it("bo'sh qatorlarni tashlaydi va ortiqcha bo'shliqni qisqartiradi", () => {
    expect(processLines("  Buyruq  chiqdi \r\n\n\tSuratga olish\t boshlandi \n")).toEqual([
      "Buyruq chiqdi",
      "Suratga olish boshlandi",
    ]);
  });

  it("matn yo'q bo'lsa bo'sh ro'yxat", () => {
    expect(processLines(null)).toEqual([]);
    expect(processLines("   \n ")).toEqual([]);
  });
});

describe("latestProcessLine", () => {
  it("oxirgi qadamni qaytaradi", () => {
    expect(latestProcessLine("Birinchi\nIkkinchi\n")).toBe("Ikkinchi");
    expect(latestProcessLine(undefined)).toBeNull();
  });
});
