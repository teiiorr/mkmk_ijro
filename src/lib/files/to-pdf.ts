import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";

/**
 * Topşiriq javobiga biriktirilgan rasm va ofis hujjatlarini PDF'ga aylantiradi: tekşiruvçi
 * har qanday javobni bir xil körinişda oçadi va çop etadi. Aylantirib bölmasa (format tanish
 * emas, serverda LibreOffice yöq, fayl buzuq) asl fayl qaytadi: javob hech qaçon yöqolmaydi.
 */

const run = promisify(execFile);

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".tif", ".tiff", ".bmp", ".heic", ".heif", ".avif"]);
const OFFICE_EXT = new Set([".doc", ".docx", ".rtf", ".odt", ".ppt", ".pptx", ".odp", ".xls", ".xlsx", ".ods"]);

// A4, punktlarda; rasm sahifaga hoşiyalar bilan sig'diriladi.
const A4: [number, number] = [595.28, 841.89];
const MARGIN = 24;
// Telefondagi 12 MP rasm PDF'ni keraksiz og'irlaştirmasin: çop etiş uçun 3000 px yetadi.
const MAX_IMAGE_PX = 3000;
// LibreOffice 2 GB li serverda uzoq işlab qolmasin.
const OFFICE_TIMEOUT_MS = 90_000;
const MAX_SOURCE_BYTES = 60 * 1024 * 1024;

const SOFFICE = process.env.SOFFICE_BIN || "soffice";

const pdfName = (name: string) => `${name.slice(0, name.length - extname(name).length) || "javob"}.pdf`;

export function pdfConvertible(name: string): "image" | "office" | null {
  const ext = extname(name).toLowerCase();
  if (IMAGE_EXT.has(ext)) return "image";
  if (OFFICE_EXT.has(ext)) return "office";
  return null;
}

let officeAvailable: Promise<boolean> | null = null;
/** Serverda LibreOffice bormi (bir marta tekşiriladi). Yöq bölsa ofis fayllari asl holida qoladi. */
export function officeToPdfAvailable(): Promise<boolean> {
  officeAvailable ??= run(SOFFICE, ["--version"], { timeout: 20_000 }).then(
    () => true,
    () => false,
  );
  return officeAvailable;
}

async function imageToPdf(bytes: Buffer): Promise<Uint8Array> {
  // rotate(): telefon rasmlari EXIF bilan burilgan bo'ladi, PDF'da yonboşlab qolmasin.
  const jpeg = await sharp(bytes, { failOn: "none" })
    .rotate()
    .resize({ width: MAX_IMAGE_PX, height: MAX_IMAGE_PX, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 88 })
    .toBuffer({ resolveWithObject: true });
  const doc = await PDFDocument.create();
  const img = await doc.embedJpg(jpeg.data);
  const landscape = jpeg.info.width > jpeg.info.height;
  const [pw, ph] = landscape ? [A4[1], A4[0]] : A4;
  const scale = Math.min((pw - MARGIN * 2) / img.width, (ph - MARGIN * 2) / img.height, 1);
  const w = img.width * scale;
  const h = img.height * scale;
  const page = doc.addPage([pw, ph]);
  page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
  return doc.save();
}

async function officeToPdf(bytes: Buffer, ext: string): Promise<Uint8Array | null> {
  if (!(await officeToPdfAvailable())) return null;
  const dir = await mkdtemp(join(tmpdir(), "ijro-pdf-"));
  try {
    const input = join(dir, `source${ext}`);
    await writeFile(input, bytes);
    // Har bir aylantiriş öz profili bilan: bir vaqtda kelgan ikki javob bir-birini qulflamasin.
    await run(
      SOFFICE,
      ["--headless", "--norestore", `-env:UserInstallation=file://${join(dir, "profile")}`, "--convert-to", "pdf", "--outdir", dir, input],
      { timeout: OFFICE_TIMEOUT_MS },
    );
    return await readFile(join(dir, "source.pdf"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** PDF'ga aylantirilgan fayl yoki, aylantirib bölmasa, asl fayl. */
export async function toPdfIfPossible(file: File): Promise<File> {
  const kind = pdfConvertible(file.name);
  if (!kind || file.size === 0 || file.size > MAX_SOURCE_BYTES) return file;
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const pdf = kind === "image" ? await imageToPdf(bytes) : await officeToPdf(bytes, extname(file.name).toLowerCase());
    if (!pdf || pdf.byteLength === 0) return file;
    return new File([new Uint8Array(pdf)], pdfName(file.name), { type: "application/pdf" });
  } catch (e) {
    console.warn("[to-pdf] aylantirib bolmadi, asl fayl saqlanadi:", file.name, (e as Error).message);
    return file;
  }
}
