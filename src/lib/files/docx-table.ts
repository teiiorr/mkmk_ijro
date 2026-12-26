import { inflateRawSync } from "node:zlib";

/** ZIP (docx) içidan bitta faylni oladi. Qöşimça kutubxona kerak emas: docx faqat deflate işlatadi. */
function readZipEntry(zip: Buffer, name: string): Buffer | null {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) return null;
  let at = zip.readUInt32LE(end + 16);
  for (let i = zip.readUInt16LE(end + 10); i > 0; i--) {
    const [method, size, nameLength, extraLength, commentLength, start] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20), zip.readUInt16LE(at + 28), zip.readUInt16LE(at + 30), zip.readUInt16LE(at + 32), zip.readUInt32LE(at + 42)];
    if (zip.toString("utf8", at + 46, at + 46 + nameLength) === name) {
      const from = start + 30 + zip.readUInt16LE(start + 26) + zip.readUInt16LE(start + 28);
      const data = zip.subarray(from, from + size);
      return method === 0 ? data : inflateRawSync(data);
    }
    at += 46 + nameLength + extraLength + commentLength;
  }
  return null;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) => s.replace(/&(#x?[\da-f]+|\w+);/gi, (all, code: string) => (code[0] === "#" ? String.fromCodePoint(Number(code[1] === "x" ? `0${code.slice(1)}` : code.slice(1))) : (ENTITIES[code] ?? all)));

/** Word faylidagi hamma jadval qatorlari: qator → kataklar → paragraflar. */
export function readDocxTableRows(file: Buffer): string[][][] {
  const xml = readZipEntry(file, "word/document.xml")?.toString("utf8");
  if (!xml) throw new Error("Bu Word (.docx) fayli emas");
  const all = (source: string, tag: string) => source.match(new RegExp(`<w:${tag}[ >][\\s\\S]*?</w:${tag}>`, "g")) ?? [];
  return all(xml, "tr").map((row) =>
    all(row, "tc").map((cell) =>
      all(cell, "p").map((p) =>
        [...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>|<w:(?:br|tab|cr)\b[^>]*>/g)].map((m) => (m[1] !== undefined ? decode(m[1]) : " ")).join(""),
      ),
    ),
  );
}
