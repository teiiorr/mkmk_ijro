import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PDFJS_VERSION } from "./pdfjs";

describe("vendored pdf.js", () => {
  it("matches the installed pdfjs-dist and is present in public/", () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), "node_modules/pdfjs-dist/package.json"), "utf8"));
    expect(pkg.version).toBe(PDFJS_VERSION);
    for (const f of ["pdf.min.mjs", "pdf.worker.min.mjs", "standard_fonts", "cmaps"]) {
      expect(existsSync(join(process.cwd(), "public/pdfjs", PDFJS_VERSION, f))).toBe(true);
    }
  });
});
