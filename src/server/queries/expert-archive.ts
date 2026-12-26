import "server-only";
import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { expertCouncilFiles, expertCouncilSessions } from "@/lib/db/schema";
import { EXPERT_DOC_CATEGORIES, type ExpertDocCategory } from "@/lib/councils/expert-archive";

export type ExpertDoc = { id: string; name: string; url: string; size: number | null; category: ExpertDocCategory };
export type ExpertSession = { id: string; number: number; heldOn: string | null; files: ExpertDoc[] };

const isCategory = (c: string): c is ExpertDocCategory => (EXPERT_DOC_CATEGORIES as readonly string[]).includes(c);

/** Barça sonlar raqam tartibida, har birining fayllari yuklangan tartibida. */
export async function listExpertArchive(): Promise<ExpertSession[]> {
  const [sessions, files] = await Promise.all([
    db
      .select({ id: expertCouncilSessions.id, number: expertCouncilSessions.number, heldOn: expertCouncilSessions.heldOn })
      .from(expertCouncilSessions)
      .orderBy(asc(expertCouncilSessions.number)),
    db
      .select({
        id: expertCouncilFiles.id,
        sessionId: expertCouncilFiles.sessionId,
        name: expertCouncilFiles.fileName,
        url: expertCouncilFiles.fileUrl,
        size: expertCouncilFiles.fileSize,
        category: expertCouncilFiles.category,
      })
      .from(expertCouncilFiles)
      .orderBy(asc(expertCouncilFiles.uploadedAt)),
  ]);
  const bySession = new Map<string, ExpertDoc[]>();
  for (const f of files) {
    const list = bySession.get(f.sessionId) ?? [];
    // Noma'lum tur (keyin olib taşlangan bölsa) "boşqa"ga tuşadi, fayl yöqolib qolmasin.
    list.push({ id: f.id, name: f.name, url: f.url, size: f.size, category: isCategory(f.category) ? f.category : "boshqa" });
    bySession.set(f.sessionId, list);
  }
  return sessions.map((s) => ({ ...s, files: bySession.get(s.id) ?? [] }));
}
