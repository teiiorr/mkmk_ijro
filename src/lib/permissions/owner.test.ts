import { afterEach, describe, expect, it, vi } from "vitest";

// OWNER_EMAILS is read from `.env` when the module loads, so each test sets the env and
// imports a fresh copy of the module.
async function load(owners: string | undefined) {
  vi.resetModules();
  if (owners === undefined) vi.stubEnv("OWNER_EMAILS", "");
  else vi.stubEnv("OWNER_EMAILS", owners);
  return import("./owner");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("parseEmailList", () => {
  it("splits, trims, lowercases and drops empty items", async () => {
    const { parseEmailList } = await load(undefined);
    expect(parseEmailList(" A@x.uz, ,b@X.UZ ,")).toEqual(["a@x.uz", "b@x.uz"]);
    expect(parseEmailList(undefined)).toEqual([]);
    expect(parseEmailList("")).toEqual([]);
  });
});

describe("effectivePosition", () => {
  it("egasi bazadagi lavozimidan qat'i nazar direktor huquqlarini oladi", async () => {
    const { effectivePosition, OWNER_EMAILS } = await load("owner@company.uz");
    const owner = OWNER_EMAILS[0];
    expect(effectivePosition(owner, "mutaxassis")).toBe("direktor");
    expect(effectivePosition(` ${owner.toUpperCase()} `, "mutaxassis")).toBe("direktor");
  });

  it("boshqa xodimlarning lavozimi o'zgarmaydi", async () => {
    const { effectivePosition, isOwner } = await load("owner@company.uz");
    expect(effectivePosition("someone@company.uz", "mutaxassis")).toBe("mutaxassis");
    expect(effectivePosition(null, "hr")).toBe("hr");
    expect(isOwner(undefined)).toBe(false);
  });

  it("egasi sozlanmagan boʻlsa, hech kim egasi hisoblanmaydi", async () => {
    const { isOwner, OWNER_EMAILS } = await load(undefined);
    expect(OWNER_EMAILS).toEqual([]);
    expect(isOwner("anyone@company.uz")).toBe(false);
  });
});
