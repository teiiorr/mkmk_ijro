import { describe, expect, it } from "vitest";
import {
  contentDisposition,
  isWordFile,
  urlFileName,
  wordMimeType,
  wordOpenUri,
} from "./logic";

describe("Word files", () => {
  it("recognises docx, doc and rtf regardless of case", () => {
    expect(isWordFile("Buyruq 15.DOCX")).toBe(true);
    expect(isWordFile("eski.doc")).toBe(true);
    expect(isWordFile("matn.rtf")).toBe(true);
    expect(isWordFile("skan.pdf")).toBe(false);
    expect(isWordFile("docx")).toBe(false);
    expect(isWordFile(null)).toBe(false);
  });

  it("returns the right MIME type", () => {
    expect(wordMimeType("a.docx")).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(wordMimeType("a.doc")).toBe("application/msword");
    expect(wordMimeType("a.pdf")).toBe("application/octet-stream");
  });

  it("builds an Office URI that opens Word in read mode", () => {
    expect(wordOpenUri("https://app.example.uz/api/internal-docs/1/word/t/a.docx")).toBe(
      "ms-word:ofv|u|https://app.example.uz/api/internal-docs/1/word/t/a.docx",
    );
  });

  it("encodes the URL file name and strips path characters", () => {
    expect(urlFileName("Buyruq №15.docx")).toBe("Buyruq%20%E2%84%9615.docx");
    expect(urlFileName("../../etc/passwd.docx")).toBe("..%20..%20etc%20passwd.docx");
    expect(urlFileName("   ")).toBe("hujjat.docx");
  });
});

describe("contentDisposition", () => {
  it("keeps the original Unicode name via RFC 5987 with an ASCII fallback", () => {
    const v = contentDisposition("attachment", "Бўйруқ №15.docx");
    expect(v.startsWith('attachment; filename="')).toBe(true);
    expect(v).toContain("filename*=UTF-8''");
    expect(v).toContain(encodeURIComponent("Бўйруқ №15.docx"));
    expect(v).not.toMatch(/[^\x20-\x7e]/);
  });

  it("cannot be broken by quotes or newlines in the name", () => {
    const v = contentDisposition("inline", 'a"b\r\nc.docx');
    expect(v).not.toContain("\r");
    expect(v).not.toContain("\n");
    expect(v.split('"').length).toBe(3);
  });
});
