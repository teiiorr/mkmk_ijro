// Fayllarni Word'da oçiş va yuklab beriş uçun sof yordamçilar (DB yöq, server-only yöq):
// topşiriq hujjatlari va yangi alifbo ögirgiçi foydalanadi, unit-testlar bilan tekşiriladi.

const WORD_MIME: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  rtf: "application/rtf",
};

function ext(fileName: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(fileName.trim());
  return m ? m[1].toLowerCase() : "";
}

/** Fayl Microsoft Word'da ochiladimi (docx, doc, rtf). */
export function isWordFile(fileName: string | null | undefined): boolean {
  return !!fileName && ext(fileName) in WORD_MIME;
}

export function wordMimeType(fileName: string): string {
  return WORD_MIME[ext(fileName)] ?? "application/octet-stream";
}

/**
 * Office URI sxemasi: Word'ni oʻqish rejimida ochadi va hujjatni ushbu HTTPS manzildan
 * oʻzi yuklab oladi (kompyuterda ham, telefondagi Word ilovasida ham ishlaydi).
 * https://learn.microsoft.com/office/client-developer/office-uri-schemes
 */
export function wordOpenUri(absoluteFileUrl: string): string {
  return `ms-word:ofv|u|${absoluteFileUrl}`;
}

/** URL yoʻlining oxirgi segmenti uchun xavfsiz fayl nomi (Word oynasi sarlavhasida koʻrinadi). */
export function urlFileName(fileName: string): string {
  const cleaned = fileName.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim();
  return encodeURIComponent(cleaned || "hujjat.docx");
}

// Content-Disposition endi umumiy (Android ilovasi uçun alohida yozuv bilan): şu yerdan ham olinadi.
export { contentDisposition } from "@/lib/app-shell";
