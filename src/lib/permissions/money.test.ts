import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Same fake DB as grants.test.ts: every grants lookup resolves to `q.rows` and is counted.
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

async function load(env: { editors?: string; owners?: string }) {
  vi.resetModules();
  vi.stubEnv("PROJECT_EDITOR_EMAILS", env.editors ?? "");
  vi.stubEnv("PROJECT_DOC_UPLOADER_EMAILS", "");
  vi.stubEnv("OWNER_EMAILS", env.owners ?? "");
  return import("./money");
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

describe("canSeeMoney", () => {
  it("shows money to allowlisted editors and the owner without querying grants", async () => {
    const m = await load(ENV);
    expect(await m.canSeeMoney(user("editor@company.uz"))).toBe(true);
    expect(await m.canSeeMoney(user(" Owner@Company.UZ "))).toBe(true);
    expect(q.calls).toBe(0);
  });

  it("shows money to a user granted `money.view` in the UI", async () => {
    const m = await load(ENV);
    q.rows = [{ capability: "money.view" }];
    expect(await m.canSeeMoney(user("finance@company.uz"))).toBe(true);
  });

  it("hides money from a user with neither the allowlist nor the grant", async () => {
    const m = await load(ENV);
    expect(await m.canSeeMoney(user("random@company.uz"))).toBe(false);
    expect(await m.canSeeMoney(user(null))).toBe(false);
  });

  it("a `projects.edit` grant alone does not reveal amounts", async () => {
    const m = await load(ENV);
    q.rows = [{ capability: "projects.edit" }];
    expect(await m.canSeeMoney(user("granted@company.uz"))).toBe(false);
  });

  it("fails closed when the grants table is unavailable", async () => {
    const m = await load(ENV);
    q.rows = new Error('relation "user_permissions" does not exist');
    expect(await m.canSeeMoney(user("random@company.uz"))).toBe(false);
  });
});

describe("canEditMoney", () => {
  it("follows the project-editor rule: allowlist, owner or `projects.edit` grant", async () => {
    const m = await load(ENV);
    expect(await m.canEditMoney(user("editor@company.uz"))).toBe(true);
    expect(await m.canEditMoney(user("owner@company.uz"))).toBe(true);
    q.rows = [{ capability: "projects.edit" }];
    expect(await m.canEditMoney(user("granted@company.uz"))).toBe(true);
  });

  it("a `money.view` grant lets you see amounts but not change payment status", async () => {
    const m = await load(ENV);
    q.rows = [{ capability: "money.view" }];
    expect(await m.canEditMoney(user("finance@company.uz"))).toBe(false);
  });
});
