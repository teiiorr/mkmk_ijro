import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { departments, externalCompanies, users } from "@/lib/db/schema";
import { listProjectTypes } from "./stages";

/** Loyiha formasi röyxatlari: turlar, studiyalar, nazoratçi böla oladigan xodimlar. */
export async function getProjectFormOptions(locale: string) {
  const [types, companies, people] = await Promise.all([
    listProjectTypes(locale),
    db.select({ id: externalCompanies.id, name: externalCompanies.name }).from(externalCompanies).where(eq(externalCompanies.status, "approved")).orderBy(asc(externalCompanies.name)),
    db
      .select({ id: users.id, fullName: users.fullName, position: users.position, departmentName: departments.name, avatarUrl: users.avatarUrl })
      .from(users)
      .leftJoin(departments, eq(departments.id, users.departmentId))
      .where(sql`${users.status} = 'active' and ${users.position} <> 'kontragent' and ${users.hidden} = false`)
      .orderBy(asc(users.fullName)),
  ]);
  return { types, companies, people };
}
