import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { taskContributions } from "@/lib/db/schema";
import { isUuid } from "@/lib/tasks/attachments";

/** Sharhda xodimni belgilagan kişi: undan yordam (fayl) söralgan. */
export type MentionRequest = {
  requesterId: string;
  requesterName: string;
  requesterAvatarUrl: string | null;
  commentId: string;
  content: string;
  createdAt: Date;
};

export type ContributionStatus = "pending" | "approved" | "rejected";

export type ContributionItem = {
  id: string;
  fromUserId: string;
  fromName: string;
  fromAvatarUrl: string | null;
  toUserId: string;
  toName: string;
  note: string | null;
  fileName: string;
  fileSize: number | null;
  status: ContributionStatus;
  decidedAt: Date | null;
  usedAsResponseAt: Date | null;
  createdAt: Date;
};

/**
 * Xodimni şu topşiriq sharhida belgilaganlar: har bir belgilagan uçun eng sönggi sharh.
 * Öz-özini belgilaş va öçirilgan sharhlar hisobga olinmaydi.
 */
export async function listMentionRequests(taskId: string, userId: string): Promise<MentionRequest[]> {
  if (!isUuid(taskId)) return [];
  const rows = (await db.execute(sql`
    select distinct on (c.user_id)
      c.user_id as "requesterId",
      u.full_name as "requesterName",
      u.avatar_url as "requesterAvatarUrl",
      c.id as "commentId",
      c.content,
      c.created_at as "createdAt"
    from task_comments c
    join users u on u.id = c.user_id
    where c.task_id = ${taskId}
      and c.deleted_at is null
      and c.user_id <> ${userId}
      and ${userId}::uuid = any(c.mentions)
    order by c.user_id, c.created_at desc
  `)) as unknown as (Omit<MentionRequest, "createdAt"> & { createdAt: string | Date })[];
  return rows
    .map((r) => ({ ...r, createdAt: new Date(r.createdAt) }))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

/** Şu topşiriqdagi yordam fayllari: xodim yuborgan yoki unga yuborilganlari (yangisi yuqorida). */
export async function listContributions(taskId: string, userId: string): Promise<ContributionItem[]> {
  if (!isUuid(taskId)) return [];
  const rows = (await db.execute(sql`
    select
      k.id,
      k.from_user_id as "fromUserId",
      fu.full_name as "fromName",
      fu.avatar_url as "fromAvatarUrl",
      k.to_user_id as "toUserId",
      tu.full_name as "toName",
      k.note,
      k.file_name as "fileName",
      k.file_size as "fileSize",
      k.status,
      k.decided_at as "decidedAt",
      k.used_as_response_at as "usedAsResponseAt",
      k.created_at as "createdAt"
    from task_contributions k
    join users fu on fu.id = k.from_user_id
    join users tu on tu.id = k.to_user_id
    where k.task_id = ${taskId} and (k.from_user_id = ${userId} or k.to_user_id = ${userId})
    order by k.created_at desc
  `)) as unknown as (ContributionItem & { decidedAt: string | null; usedAsResponseAt: string | null; createdAt: string })[];
  return rows.map((r) => ({
    ...r,
    decidedAt: r.decidedAt ? new Date(r.decidedAt) : null,
    usedAsResponseAt: r.usedAsResponseAt ? new Date(r.usedAsResponseAt) : null,
    createdAt: new Date(r.createdAt),
  }));
}

export async function getContribution(id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db.select().from(taskContributions).where(eq(taskContributions.id, id)).limit(1);
  return row ?? null;
}
