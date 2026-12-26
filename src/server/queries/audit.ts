import "server-only";
import { and, desc, eq, gte, ilike, lte, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { activityLog, users } from "@/lib/db/schema";
import { queryVariants } from "@/lib/search-layout";

export type AuditFilters = {
  userId?: string | null;
  action?: string | null;
  entityType?: string | null;
  from?: string | null;
  to?: string | null;
  search?: string | null;
  view?: AuditView | null;
};

/** `changes`: faqat qöşiş, özgartiriş va öçiriş. `studios`: faqat studiyalarning kirişlari va işlari. */
export const AUDIT_VIEWS = ["all", "changes", "studios"] as const;
export type AuditView = (typeof AUDIT_VIEWS)[number];
export const isAuditView = (v: unknown): v is AuditView => AUDIT_VIEWS.includes(v as AuditView);

export async function listAudit(f: AuditFilters, limit = 500) {
  const conds = [] as ReturnType<typeof eq>[];
  if (f.userId) conds.push(eq(activityLog.userId, f.userId));
  if (f.action) conds.push(ilike(activityLog.action, `${f.action}%`));
  if (f.entityType) conds.push(eq(activityLog.entityType, f.entityType));
  if (f.from) conds.push(gte(activityLog.createdAt, new Date(f.from)));
  if (f.to) conds.push(lte(activityLog.createdAt, new Date(f.to)));
  if (f.search) {
    // Klaviatura joylashuvini sezmaydi: asl + almashtirilgan (RU<->US) variant har bir ustunda.
    const patterns = queryVariants(f.search).map((v) => `%${v}%`);
    if (patterns.length) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      conds.push(or(...patterns.flatMap((s) => [ilike(activityLog.action, s), ilike(activityLog.entityType, s)])) as any);
    }
  }
  if (f.view === "changes") {
    conds.push(sql`${activityLog.action} ~ '(created|added|uploaded|invited|submitted|assigned|set|deleted|removed|archived|updated|changed|reordered|recategorized|completed)$'`);
  }
  if (f.view === "studios") conds.push(eq(users.position, "kontragent"));
  const where = conds.length > 0 ? and(...conds) : undefined;
  return db
    .select({
      id: activityLog.id,
      action: activityLog.action,
      entityType: activityLog.entityType,
      entityId: activityLog.entityId,
      oldValue: activityLog.oldValue,
      newValue: activityLog.newValue,
      ipAddress: activityLog.ipAddress,
      createdAt: activityLog.createdAt,
      userId: activityLog.userId,
      userName: users.fullName,
      userAvatarUrl: users.avatarUrl,
    })
    .from(activityLog)
    .leftJoin(users, eq(users.id, activityLog.userId))
    .where(where)
    .orderBy(desc(activityLog.createdAt))
    .limit(limit);
}

export type AuditRow = Awaited<ReturnType<typeof listAudit>>[number];

/** Yozuv nima haqida: loyiha, studiya, xodim, bölim yoki vazifa nomi. Bosqiç uçun loyihasining nomi. */
export async function auditSubjects(rows: { entityId: string | null }[]): Promise<Map<string, string>> {
  const ids = [...new Set(rows.map((r) => r.entityId).filter((id): id is string => !!id))];
  if (ids.length === 0) return new Map();
  const list = sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `);
  const found = await db.execute<{ id: string; name: string }>(sql`
    select id, name from projects where id in (${list})
    union all select s.id, p.name from project_stages s join projects p on p.id = s.project_id where s.id in (${list})
    union all select id, title from tasks where id in (${list})
    union all select id, full_name from users where id in (${list})
    union all select id, name from external_companies where id in (${list})
    union all select id, name from departments where id in (${list})
  `);
  return new Map([...found].map((r) => [r.id, r.name]));
}
