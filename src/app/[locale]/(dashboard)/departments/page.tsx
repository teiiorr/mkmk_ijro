import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { DepartmentsManager } from "@/components/hr/departments-manager";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { listDepartments } from "@/server/queries/departments";

export default async function DepartmentsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!["direktor", "orinbosar"].includes(session.user.position)) redirect("/dashboard");

  const [departments, managers] = await Promise.all([
    listDepartments(),
    db
      .select({ id: users.id, fullName: users.fullName })
      .from(users)
      .where(sql`${users.position} in ('direktor','orinbosar','koordinator','bolim_boshligi') AND ${users.status} = 'active' AND ${users.hidden} = false`)
      .orderBy(users.fullName),
  ]);
  return <DepartmentsManager departments={departments} managers={managers} />;
}
