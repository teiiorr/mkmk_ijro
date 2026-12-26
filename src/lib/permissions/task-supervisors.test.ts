import { afterEach, describe, expect, it, vi } from "vitest";

async function load(supervisors: string) {
  vi.resetModules();
  vi.stubEnv("TASK_SUPERVISOR_EMAILS", supervisors);
  return import("./task-supervisors");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("isTaskSupervisorEmail", () => {
  it("matches the configured addresses, ignoring case and spaces", async () => {
    const { isTaskSupervisorEmail } = await load(" Nazorat@Company.uz , ikkinchi@company.uz");
    expect(isTaskSupervisorEmail("nazorat@company.uz")).toBe(true);
    expect(isTaskSupervisorEmail(" NAZORAT@company.uz ")).toBe(true);
    expect(isTaskSupervisorEmail("ikkinchi@company.uz")).toBe(true);
  });

  it("grants nobody else, and nobody at all when the list is empty", async () => {
    const m = await load("nazorat@company.uz");
    expect(m.isTaskSupervisorEmail("nazorat.boshqa@company.uz")).toBe(false);
    expect(m.isTaskSupervisorEmail("")).toBe(false);
    expect(m.isTaskSupervisorEmail(null)).toBe(false);
    expect((await load("")).isTaskSupervisorEmail("nazorat@company.uz")).toBe(false);
  });
});
