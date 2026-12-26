import "server-only";
import { auth } from "@/lib/auth";
import { statFileForDownload } from "@/lib/upload";
import { isOwner } from "@/lib/permissions/owner";
import { getContribution } from "@/server/queries/task-contributions";

/**
 * Yordam faylini oçiş: faqat yuboruvçi, qabul qiluvçi va tizim egasi. Boşqa iştirokçilar
 * (topşiriq bergan ham) uni körmaydi: u javob emas, ikki kişi orasidagi yordam.
 */
export async function loadContributionForViewer(id: string) {
  const session = await auth();
  if (!session?.user?.id) return { status: 401 as const };
  const c = await getContribution(id);
  if (!c) return { status: 404 as const };
  const me = session.user.id;
  if (c.fromUserId !== me && c.toUserId !== me && !isOwner(session.user.email)) return { status: 403 as const };
  const name = c.fileUrl.split("/").pop() ?? "";
  const file = await statFileForDownload(`task-contributions/${c.taskId}`, name);
  if (!file) return { status: 404 as const };
  return { status: 200 as const, contribution: c, file };
}
