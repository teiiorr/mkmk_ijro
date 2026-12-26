import { afterEach, describe, expect, it, vi } from "vitest";
import { firstDirectorEmail, isAllowedSetupEmail } from "./setup-guard";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("setup guard", () => {
  it("allows any e-mail when FIRST_DIRECTOR_EMAIL is not set", () => {
    vi.stubEnv("FIRST_DIRECTOR_EMAIL", "");
    expect(firstDirectorEmail()).toBeNull();
    expect(isAllowedSetupEmail("someone@example.com")).toBe(true);
  });

  it("allows only the configured director, ignoring case and spaces", () => {
    vi.stubEnv("FIRST_DIRECTOR_EMAIL", " Rahbar@Company.uz ");
    expect(firstDirectorEmail()).toBe("rahbar@company.uz");
    expect(isAllowedSetupEmail("rahbar@company.uz")).toBe(true);
    expect(isAllowedSetupEmail("RAHBAR@company.uz ")).toBe(true);
    expect(isAllowedSetupEmail("intruder@example.com")).toBe(false);
  });
});
