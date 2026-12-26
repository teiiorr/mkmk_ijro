import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { auditLabel } from "./audit-labels";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !name.includes(".test.") ? [path] : [];
  });
}

describe("auditLabel", () => {
  it("jurnalga yoziladigan har bir kodning nomi bor", () => {
    const codes = new Set<string>();
    for (const file of sources("src")) {
      for (const call of readFileSync(file, "utf8").matchAll(/logActivity\(\{[\s\S]*?action:([^\n]*)/g)) {
        for (const [, code] of call[1].matchAll(/["`]([a-z_]+\.[a-z_]*)/g)) codes.add(code);
      }
    }
    expect(codes.size).toBeGreaterThan(40);
    expect([...codes].filter((code) => !auditLabel(code))).toEqual([]);
  });

  it("aniq kod umumiy nomdan ustun turadi", () => {
    expect(auditLabel("stage.payment_added")).toBe("paymentAdded");
    expect(auditLabel("stage.payment_files_added")).toBe("paymentUpdated");
    expect(auditLabel("stage.request_deadline")).toBe("requestSent");
    expect(auditLabel("stage.request_approved")).toBe("requestDecided");
    expect(auditLabel("nomaʼlum.kod")).toBeNull();
  });
});
