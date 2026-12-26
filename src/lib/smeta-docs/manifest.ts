// Smeta komissiyasi arxivining özgarmas qismi (1–30-sonlar): fayllar serverda
// UPLOAD_DIR/smeta-docs ichida, bu yerda faqat metama'lumot. Mijoz ham, server ham işlatadi.
import manifest from "@/data/smeta-docs.json";

export type SmetaDocKind = "pdf" | "word" | "image" | "other";
export type SmetaManifestFile = { id: string; name: string; kind: SmetaDocKind; size: number; sealed: boolean };
export type SmetaManifestItem = { n: number; date: string | null; dateLabel: string | null; files: SmetaManifestFile[] };

export const SMETA_MANIFEST = manifest as { lastNumber: number; totalFiles: number; items: SmetaManifestItem[] };

export const isManifestNumber = (n: number) => SMETA_MANIFEST.items.some((i) => i.n === n);

export function smetaDocKind(name: string): SmetaDocKind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "pdf";
  if (["doc", "docx", "rtf", "odt"].includes(ext)) return "word";
  if (["jpg", "jpeg", "png", "webp", "heic", "gif"].includes(ext)) return "image";
  return "other";
}
