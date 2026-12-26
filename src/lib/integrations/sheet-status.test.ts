import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Google Sheets -> projects.currentStatus sync. There is no built-in sheet URL:
// without SHEET_STATUS_CSV_URL the sync is disabled and must not touch the
// network or the database.

const dbm = vi.hoisted(() => ({ select: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: dbm }));
vi.mock("@/lib/db/schema", () => ({ projects: {} }));
vi.mock("@/lib/audit", () => ({ logActivity: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { SHEET_NOT_CONFIGURED, sheetCsvUrl, syncProjectStatusesFromSheet } from "./sheet-status";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  dbm.select.mockReset();
  dbm.update.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("sheetCsvUrl", () => {
  it("returns null when the variable is unset", () => {
    vi.stubEnv("SHEET_STATUS_CSV_URL", undefined);
    expect(sheetCsvUrl()).toBeNull();
  });

  it("returns null for an empty or blank value", () => {
    vi.stubEnv("SHEET_STATUS_CSV_URL", "");
    expect(sheetCsvUrl()).toBeNull();
    vi.stubEnv("SHEET_STATUS_CSV_URL", "   ");
    expect(sheetCsvUrl()).toBeNull();
  });

  it("returns the configured URL, trimmed", () => {
    vi.stubEnv("SHEET_STATUS_CSV_URL", "  https://example.test/sheet.csv ");
    expect(sheetCsvUrl()).toBe("https://example.test/sheet.csv");
  });
});

describe("syncProjectStatusesFromSheet", () => {
  it("is disabled without a URL: no fetch, no database access", async () => {
    vi.stubEnv("SHEET_STATUS_CSV_URL", undefined);
    const r = await syncProjectStatusesFromSheet({ dryRun: true });
    expect(r.ok).toBe(false);
    expect(r.error).toBe(SHEET_NOT_CONFIGURED);
    expect(r.fetched).toBe(0);
    expect(r.updated).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dbm.select).not.toHaveBeenCalled();
    expect(dbm.update).not.toHaveBeenCalled();
  });

  it("fetches only the configured URL with a neutral user agent", async () => {
    vi.stubEnv("SHEET_STATUS_CSV_URL", "https://example.test/sheet.csv");
    fetchMock.mockResolvedValue(new Response("", { status: 200 }));
    const r = await syncProjectStatusesFromSheet({ dryRun: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://example.test/sheet.csv");
    expect(init.headers["user-agent"]).toBe("sheet-status-sync");
    // Empty sheet: the safety stop kicks in before any database access.
    expect(r.ok).toBe(false);
    expect(r.error).toBe("no_rows_parsed");
    expect(dbm.select).not.toHaveBeenCalled();
  });

  it("reports HTTP failures without touching the database", async () => {
    vi.stubEnv("SHEET_STATUS_CSV_URL", "https://example.test/sheet.csv");
    fetchMock.mockResolvedValue(new Response("nope", { status: 404 }));
    const r = await syncProjectStatusesFromSheet();
    expect(r.ok).toBe(false);
    expect(r.error).toBe("sheet_http_404");
    expect(dbm.select).not.toHaveBeenCalled();
  });
});
