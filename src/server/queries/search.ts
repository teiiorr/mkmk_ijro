import "server-only";
import { and, desc, eq, exists, isNotNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { externalCompanies, projects, projectStudios, projectTeamMembers, users } from "@/lib/db/schema";
import { queryVariants } from "@/lib/search-layout";
import { LIVE_PROJECT } from "@/server/queries/dashboards";

export type SearchHit = { id: string; label: string; sub: string | null; href: string };
export type SearchResults = { projects: SearchHit[]; studios: SearchHit[]; employees: SearchHit[] };
export const EMPTY_SEARCH: SearchResults = { projects: [], studios: [], employees: [] };

// Oʻzbekcha qidiruv: apostrof variantlari (ʻ ʼ ʹ ' ' ` ´ ') va registrni e'tiborsiz
// qoldiramiz — "Xoʻjayev" == "Xo'jayev" == "Xojayev". Ustun va so'rov ikkala
// tomondan bir xil normallashtiriladi.
const APOS = "ʻʼʹ‘’`´'";
const norm = (col: unknown) => sql`translate(lower(${col}), ${APOS}, '')`;
const normalizeTerm = (q: string) => q.toLowerCase().replace(/[ʻʼʹ‘’`´']/g, "").trim();

const PER_GROUP = 8;

/** Film nomi, rejissyori yoki studiyasi böyiça ham topiladi: rahbar qaysi birini eslasa, şuni yozadi. */
export async function globalSearch(q: string, can: { studios: boolean; employees: boolean }): Promise<SearchResults> {
  // Klaviatura joylashuvini sezmaydi: asl + almashtirilgan (RU<->US) variantlar uchun LIKE naqshlari.
  const likes = queryVariants(normalizeTerm(q))
    .map((v) => normalizeTerm(v))
    .filter((v) => v.length >= 2)
    .map((v) => `%${v}%`);
  if (likes.length === 0) return EMPTY_SEARCH;
  /** Ustun berilgan har qanday variantga mos kelsa (OR). */
  const anyLike = (col: unknown) => sql`(${sql.join(likes.map((l) => sql`${norm(col)} like ${l}`), sql` or `)})`;

  const director = sql<string | null>`(select string_agg(m.full_name, ', ' order by m.order_index) from project_team_members m where m.project_id = ${projects.id} and m.role = 'director')`;

  const [prj, std, emp] = await Promise.all([
    db
      .select({ id: projects.id, label: projects.name, sub: director })
      .from(projects)
      .where(
        and(
          LIVE_PROJECT,
          sql`(${anyLike(projects.name)} or ${exists(
            db.select({ x: sql`1` }).from(projectTeamMembers).where(and(eq(projectTeamMembers.projectId, projects.id), anyLike(projectTeamMembers.fullName))),
          )} or ${exists(
            db
              .select({ x: sql`1` })
              .from(projectStudios)
              .innerJoin(externalCompanies, eq(externalCompanies.id, projectStudios.companyId))
              .where(and(eq(projectStudios.projectId, projects.id), anyLike(externalCompanies.name))),
          )})`,
        ),
      )
      .orderBy(desc(anyLike(projects.name)), projects.name)
      .limit(PER_GROUP),
    can.studios
      ? db
          .select({ id: externalCompanies.id, label: externalCompanies.name, sub: externalCompanies.contactPhone })
          .from(externalCompanies)
          .where(and(isNotNull(externalCompanies.name), anyLike(externalCompanies.name)))
          .orderBy(externalCompanies.name)
          .limit(PER_GROUP)
      : [],
    can.employees
      ? db
          .select({ id: users.id, label: users.fullName, sub: users.email })
          .from(users)
          .where(and(sql`${users.position} <> 'kontragent'`, eq(users.hidden, false), sql`(${anyLike(users.fullName)} or ${anyLike(users.email)})`))
          .orderBy(users.fullName)
          .limit(PER_GROUP)
      : [],
  ]);

  const to = (base: string) => (r: { id: string; label: string; sub: string | null }): SearchHit => ({ ...r, href: `${base}/${r.id}` });
  return { projects: prj.map(to("/projects")), studios: std.map(to("/contractors")), employees: emp.map(to("/employees")) };
}
