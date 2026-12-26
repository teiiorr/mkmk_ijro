import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Grants live in the DB (user_permissions). The singleton is replaced by a fake query builder:
// every `select().from().where()` resolves to `q.rows` (or rejects when it is an Error) and is
// counted, so we can assert that the e-mail allowlist short-circuits without touching the DB.
const q = vi.hoisted(() => ({ rows: [] as { capability: string }[] | Error, calls: 0 }));
vi.mock("@/lib/db", () => {
  const chain = {
    from: () => chain,
    where: () => {
      q.calls++;
      return q.rows instanceof Error ? Promise.reject(q.rows) : Promise.resolve(q.rows);
    },
  };
  return { db: { select: () => chain } };
});

// The allowlists (PROJECT_EDITOR_EMAILS, OWNER_EMAILS) are read from `.env` when the modules
// load, so each test sets the env and imports a fresh copy.
async function load(env: { editors?: string; owners?: string }) {
  vi.resetModules();
  vi.stubEnv("PROJECT_EDITOR_EMAILS", env.editors ?? "");
  vi.stubEnv("PROJECT_DOC_UPLOADER_EMAILS", "");
  vi.stubEnv("OWNER_EMAILS", env.owners ?? "");
  return import("./grants");
}

const ENV = { editors: "editor@company.uz", owners: "owner@company.uz" };
const user = (email: string | null) => ({ id: "11111111-1111-4111-8111-111111111111", email });

beforeEach(() => {
  q.rows = [];
  q.calls = 0;
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("canUserEditProjects", () => {
  it("allows an allowlisted editor without querying grants", async () => {
    const m = await load(ENV);
    expect(await m.canUserEditProjects(user(" Editor@Company.uz "))).toBe(true);
    expect(q.calls).toBe(0);
  });

  it("allows the platform owner even when they are not on the editor allowlist", async () => {
    const m = await load({ owners: "owner@company.uz" });
    expect(await m.canUserEditProjects(user("OWNER@company.uz"))).toBe(true);
    expect(q.calls).toBe(0);
  });

  it("allows a user the owner granted `projects.edit` in the UI (not on the allowlist)", async () => {
    const m = await load(ENV);
    q.rows = [{ capability: "projects.edit" }];
    expect(await m.canUserEditProjects(user("granted@company.uz"))).toBe(true);
    expect(q.calls).toBe(1);
  });

  it("denies a user with neither the allowlist nor the grant", async () => {
    const m = await load(ENV);
    expect(await m.canUserEditProjects(user("random@company.uz"))).toBe(false);
    expect(await m.canUserEditProjects(user(null))).toBe(false);
  });

  it("does not treat other grants (money.view, upload_docs, chat_read) as edit rights", async () => {
    const m = await load(ENV);
    q.rows = [{ capability: "money.view" }, { capability: "projects.upload_docs" }, { capability: "contractors.chat_read" }];
    expect(await m.canUserEditProjects(user("random@company.uz"))).toBe(false);
  });

  it("fails closed when the grants table is unavailable", async () => {
    const m = await load(ENV);
    q.rows = new Error('relation "user_permissions" does not exist');
    expect(await m.canUserEditProjects(user("random@company.uz"))).toBe(false);
  });
});
