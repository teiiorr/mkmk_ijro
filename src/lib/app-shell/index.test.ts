import { describe, expect, it } from "vitest";
import { asciiFileName, contentDisposition, downloadHrefFor, isAndroidWebView, safeViewerSrc, viewerHref } from "./index";

const WV = "Mozilla/5.0 (Linux; Android 13; SM-A535F Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.71 Mobile Safari/537.36";
const CHROME = "Mozilla/5.0 (Linux; Android 13; SM-A535F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";

describe("isAndroidWebView", () => {
  it("detects the app WebView but not the regular browser", () => {
    expect(isAndroidWebView(WV)).toBe(true);
    expect(isAndroidWebView(`${CHROME} IjroApp/1.1`)).toBe(true);
    expect(isAndroidWebView(CHROME)).toBe(false);
    expect(isAndroidWebView(null)).toBe(false);
  });
});

describe("contentDisposition", () => {
  it("keeps the UTF-8 name for browsers", () => {
    expect(contentDisposition("attachment", "Хат.pdf", CHROME)).toBe(
      `attachment; filename="_.pdf"; filename*=UTF-8''%D0%A5%D0%B0%D1%82.pdf`,
    );
  });

  it("gives old Android the only form it parses, with a readable ASCII name", () => {
    // URLUtil.guessFileName: attachment;\s*filename\s*=\s*("?)([^"]*)\1\s*$
    const re = /^attachment;\s*filename\s*=\s*("?)([^"]*)\1\s*$/i;
    const h = contentDisposition("inline", "Ҳисобот 2026 (ўқув).pdf", WV);
    expect(h).toMatch(re);
    expect(h.match(re)?.[2]).toBe("Hisobot 2026 (o'quv).pdf");
  });
});

describe("asciiFileName", () => {
  it("transliterates Uzbek and Russian Cyrillic and drops unsafe characters", () => {
    expect(asciiFileName("Қарор №5: Шарҳ.docx")).toBe("Qaror _5_ Sharh.docx");
    expect(asciiFileName("Gʻaybullayev.pdf")).toBe("G'aybullayev.pdf");
    expect(asciiFileName("Щука и ёж.pdf")).toBe("Shuka i yoj.pdf");
    expect(asciiFileName("   ")).toBe("hujjat");
  });
});

describe("viewer links", () => {
  it("accepts only our own /api/ paths", () => {
    expect(safeViewerSrc("/api/task-attachments/1/view")).toBe("/api/task-attachments/1/view");
    expect(safeViewerSrc("//evil.com/api/x")).toBeNull();
    expect(safeViewerSrc("https://evil.com/api/x")).toBeNull();
    expect(safeViewerSrc("/projects/1")).toBeNull();
  });

  it("builds the viewer and download URLs", () => {
    expect(viewerHref("uz-latn", "/api/a/1/view", "X.pdf")).toBe("/uz-latn/korish?src=%2Fapi%2Fa%2F1%2Fview&name=X.pdf");
    expect(downloadHrefFor("/api/task-attachments/1/view")).toBe("/api/task-attachments/1/download");
    expect(downloadHrefFor("/api/files/stage-docs/a.pdf")).toBe("/api/files/stage-docs/a.pdf");
  });
});
