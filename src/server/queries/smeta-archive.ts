import "server-only";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { smetaArchiveFiles, smetaArchiveSessions } from "@/lib/db/schema";

/** Arxivga tizimdan qöşilgan son: manifestda yöq yangi son yoki manifestdagi songa sana/fayl. */
export type SmetaArchiveSession = { number: number; heldOn: string | null };
/** `docId` — smeta-docs ichidagi nisbiy yöl ("31/<uuid>.pdf"), manifest fayllari id'si bilan bir xil şaklda. */
export type SmetaArchiveFile = { id: string; number: number; name: string; docId: string; size: number | null };
export type SmetaArchive = { sessions: SmetaArchiveSession[]; files: SmetaArchiveFile[] };

export const SMETA_DOCS_URL_PREFIX = "/api/files/smeta-docs/";

// 0057 hali qöllanmagan bazada (lokal nusxa) Smeta sahifasi yiqilmasin: arxiv manifestdan körinadi.
function isMissingTable(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } } | null;
  return err?.code === "42P01" || err?.cause?.code === "42P01";
}

export async function listSmetaArchive(): Promise<SmetaArchive> {
  try {
    const [sessions, files] = await Promise.all([
      db
        .select({ number: smetaArchiveSessions.number, heldOn: smetaArchiveSessions.heldOn })
        .from(smetaArchiveSessions)
        .orderBy(asc(smetaArchiveSessions.number)),
      db
        .select({
          id: smetaArchiveFiles.id,
          number: smetaArchiveFiles.sessionNumber,
          name: smetaArchiveFiles.fileName,
          url: smetaArchiveFiles.fileUrl,
          size: smetaArchiveFiles.fileSize,
        })
        .from(smetaArchiveFiles)
        .orderBy(asc(smetaArchiveFiles.uploadedAt)),
    ]);
    return {
      sessions,
      files: files.map(({ url, ...f }) => ({ ...f, docId: url.slice(SMETA_DOCS_URL_PREFIX.length) })),
    };
  } catch (e) {
    if (isMissingTable(e)) return { sessions: [], files: [] };
    throw e;
  }
}
