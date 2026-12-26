"use server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { smetaArchiveFiles } from "@/lib/db/schema";
import { signDocToken } from "@/lib/smeta-docs/token";
import { SMETA_MANIFEST } from "@/lib/smeta-docs/manifest";
import { SMETA_DOCS_URL_PREFIX } from "@/server/queries/smeta-archive";

// Manifestdagi haqiqiy fayl id'lari — token faqat shular va arxivga qöşilgan fayllar uchun beriladi.
const IDS = new Set(SMETA_MANIFEST.items.flatMap((i) => i.files.map((f) => f.id)));

/**
 * "Word'da ochish" uchun imzolangan token. Faqat tizimga kirgan ichki xodimga
 * (studiyalarga emas) va faqat mavjud fayl uchun beriladi. null — ruxsat yoʻq.
 */
export async function signSmetaDocForWord(id: string): Promise<string | null> {
  const session = await auth();
  if (!session?.user?.id || session.user.position === "kontragent") return null;
  if (!IDS.has(id)) {
    const [row] = await db
      .select({ id: smetaArchiveFiles.id })
      .from(smetaArchiveFiles)
      .where(eq(smetaArchiveFiles.fileUrl, `${SMETA_DOCS_URL_PREFIX}${id}`))
      .limit(1);
    if (!row) return null;
  }
  return signDocToken(id);
}
