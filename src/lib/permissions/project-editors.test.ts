import { afterEach, describe, expect, it, vi } from "vitest";

// The allowlists come from `.env` (PROJECT_EDITOR_EMAILS, PROJECT_DOC_UPLOADER_EMAILS, and
// OWNER_EMAILS for the platform owner, who is always an editor) and are read when the modules
// load, so each test sets the env and imports a fresh copy. These checks gate project
// create/edit/delete, project-doc uploads and money visibility, so edge cases (null, casing,
// whitespace, unknown address, shared surname) must never throw and must fail closed.

async function load(env: { editors?: string; uploaders?: string; owners?: string }) {
  vi.resetModules();
  vi.stubEnv("PROJECT_EDITOR_EMAILS", env.editors ?? "");
  vi.stubEnv("PROJECT_DOC_UPLOADER_EMAILS", env.uploaders ?? "");
  vi.stubEnv("OWNER_EMAILS", env.owners ?? "");
  return import("./project-editors");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("canEditProjects", () => {
  it("grants nobody when the allowlist is not configured", async () => {
    const m = await load({});
    expect(m.canEditProjects("anyone@company.uz")).toBe(false);
    expect(m.canViewMoney("anyone@company.uz")).toBe(false);
  });

  it("returns false for missing/empty e-mail (fails closed)", async () => {
    const m = await load({ editors: "editor@company.uz" });
    expect(m.canEditProjects(null)).toBe(false);
    expect(m.canEditProjects(undefined)).toBe(false);
    expect(m.canEditProjects("")).toBe(false);
  });

  it("matches a listed address case- and whitespace-insensitively", async () => {
    const m = await load({ editors: " Editor@Company.uz , second@company.uz" });
    expect(m.canEditProjects("editor@company.uz")).toBe(true);
    expect(m.canEditProjects("  EDITOR@COMPANY.UZ ")).toBe(true);
    expect(m.canEditProjects("second@company.uz")).toBe(true);
  });

  it("does not grant rights to someone who only shares a surname", async () => {
    const m = await load({ editors: "aliyev.jasur@company.uz" });
    expect(m.canEditProjects("aliyev.bobur@company.uz")).toBe(false);
    expect(m.canEditProjects("aliyev")).toBe(false);
  });

  it("always treats the platform owner as an editor, even with no editor allowlist", async () => {
    const m = await load({ owners: "owner@company.uz" });
    expect(m.canEditProjects("owner@company.uz")).toBe(true);
    expect(m.canEditProjects(" OWNER@Company.uz ")).toBe(true);
    expect(m.canEditProjects("someone@company.uz")).toBe(false);
  });

  it("grants the owner nothing extra when OWNER_EMAILS is empty", async () => {
    const m = await load({ editors: "editor@company.uz" });
    expect(m.canEditProjects("owner@company.uz")).toBe(false);
  });
});

describe("canUploadProjectDocs", () => {
  it("includes every editor plus the extra uploader allowlist", async () => {
    const m = await load({ editors: "editor@company.uz", uploaders: "uploader@company.uz" });
    expect(m.canUploadProjectDocs("editor@company.uz")).toBe(true);
    expect(m.canUploadProjectDocs("uploader@company.uz")).toBe(true);
  });

  it("lets the platform owner upload", async () => {
    const m = await load({ owners: "owner@company.uz" });
    expect(m.canUploadProjectDocs("owner@company.uz")).toBe(true);
    expect(m.canUploadProjectDocs("Owner@Company.UZ")).toBe(true);
  });

  it("rejects everyone else and empty input", async () => {
    const m = await load({ editors: "editor@company.uz", uploaders: "uploader@company.uz", owners: "owner@company.uz" });
    expect(m.canUploadProjectDocs("random@company.uz")).toBe(false);
    expect(m.canUploadProjectDocs(null)).toBe(false);
  });
});

describe("canViewMoney", () => {
  it("mirrors canEditProjects exactly (editors + owner)", async () => {
    const m = await load({ editors: "editor@company.uz", uploaders: "uploader@company.uz", owners: "owner@company.uz" });
    expect(m.canViewMoney("editor@company.uz")).toBe(true);
    expect(m.canViewMoney("owner@company.uz")).toBe(true);
    expect(m.canViewMoney("uploader@company.uz")).toBe(false); // uploader, not an editor
    expect(m.canViewMoney("random@company.uz")).toBe(false);
    expect(m.canViewMoney(null)).toBe(false);
  });

  it("exposes a stable mask for hidden amounts", async () => {
    const m = await load({});
    expect(m.MONEY_MASK).toBe("***");
  });
});
