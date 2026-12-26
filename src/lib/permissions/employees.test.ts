import { afterEach, describe, expect, it, vi } from "vitest";

async function load(env: { section?: string; owners?: string }) {
  vi.resetModules();
  vi.stubEnv("EMPLOYEES_SECTION_EMAILS", env.section ?? "");
  vi.stubEnv("OWNER_EMAILS", env.owners ?? "");
  return import("./employees");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("canSeeEmployees", () => {
  it("opens the section to the director, deputies and HR when no list is configured", async () => {
    const { canSeeEmployees } = await load({});
    for (const position of ["direktor", "orinbosar", "hr"]) {
      expect(canSeeEmployees({ email: "a@company.uz", position })).toBe(true);
    }
    for (const position of ["koordinator", "bolim_boshligi", "mutaxassis", "kontragent"]) {
      expect(canSeeEmployees({ email: "a@company.uz", position })).toBe(false);
    }
  });

  it("limits it to the listed addresses when EMPLOYEES_SECTION_EMAILS is set, directors included", async () => {
    const { canSeeEmployees } = await load({ section: " Kadrlar@Company.uz " });
    expect(canSeeEmployees({ email: "kadrlar@company.uz", position: "mutaxassis" })).toBe(true);
    expect(canSeeEmployees({ email: "rahbar@company.uz", position: "direktor" })).toBe(false);
  });

  it("always lets the platform owner in and fails closed without an e-mail", async () => {
    const { canSeeEmployees } = await load({ section: "kadrlar@company.uz", owners: "owner@company.uz" });
    expect(canSeeEmployees({ email: "Owner@Company.uz", position: "mutaxassis" })).toBe(true);
    expect(canSeeEmployees({ email: "", position: "direktor" })).toBe(false);
    expect(canSeeEmployees(null)).toBe(false);
    expect(canSeeEmployees(undefined)).toBe(false);
  });
});
