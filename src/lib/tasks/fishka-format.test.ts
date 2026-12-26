import { describe, expect, it } from "vitest";
import { fishkaSeries, orderAddressees, resolutionCode, resolutionName, uzDate } from "./fishka-format";

describe("resolutionName", () => {
  it("turns 'Surname Name Patronymic' into the resolution form", () => {
    expect(resolutionName("Aliyev Gʻayrat Abdullayevich")).toBe("G.A.Aliyev");
    expect(resolutionName("Karimova Iroda Xamidovna")).toBe("I.X.Karimova");
  });

  it("copes with a missing patronymic, extra spaces and Cyrillic", () => {
    expect(resolutionName("  Valiyev   Zafar ")).toBe("Z.Valiyev");
    expect(resolutionName("Юлдашев Зафар Акмалович")).toBe("З.А.Юлдашев");
    expect(resolutionName("Valiyev")).toBe("Valiyev");
  });

  it("uses the proper oʻ/gʻ sign in the surname", () => {
    expect(resolutionName("G'aybullayev Toxir")).toBe("T.Gʻaybullayev");
    expect(resolutionName("Oxunjo’jayev Boburxo'ja")).toBe("B.Oxunjoʻjayev");
  });
});

describe("fishkaSeries", () => {
  it("maps the letter and XDFU types in either script, nothing else", () => {
    expect(fishkaSeries("Xat")).toBe("xat");
    expect(fishkaSeries(" xat ")).toBe("xat");
    expect(fishkaSeries("Хат")).toBe("xat");
    expect(fishkaSeries("XDFU")).toBe("xdfu");
    expect(fishkaSeries("xdfu")).toBe("xdfu");
    expect(fishkaSeries("Buyruq")).toBeNull();
    expect(fishkaSeries("Xatlar")).toBeNull();
    expect(fishkaSeries(null)).toBeNull();
  });
});

describe("orderAddressees", () => {
  const people = [
    { id: "a", fullName: "Aliyev Anvar Akmalovich", position: "mutaxassis" },
    { id: "b", fullName: "Boboyev Bobur Botirovich", position: "bolim_boshligi" },
    { id: "c", fullName: "Valiyev Vali Vohidovich", position: "mutaxassis" },
    { id: "d", fullName: "Gʻaniyev Gani Gofurovich", position: "orinbosar" },
  ];

  it("puts higher positions first and keeps the main assignee marked in place", () => {
    expect(orderAddressees(people, "a")).toEqual([
      { name: "G.G.Gʻaniyev", main: false },
      { name: "B.B.Boboyev", main: false },
      { name: "A.A.Aliyev", main: true },
      { name: "V.V.Valiyev", main: false },
    ]);
  });

  it("lists the main assignee first among equals", () => {
    expect(orderAddressees(people, "c").slice(2).map((p) => p.name)).toEqual(["V.V.Valiyev", "A.A.Aliyev"]);
  });
});

describe("uzDate", () => {
  it("writes the date like the template", () => {
    expect(uzDate("2026-11-09")).toBe("2026-yil 9-noyabr");
    expect(uzDate("2026-10-26")).toBe("2026-yil 26-oktabr");
  });
});

describe("resolutionCode", () => {
  it("is RC followed by 8 digits", () => {
    expect(resolutionCode("83371751")).toBe("RC83371751");
    expect(resolutionCode()).toMatch(/^RC\d{8}$/);
  });
});
