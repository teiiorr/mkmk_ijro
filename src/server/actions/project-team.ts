"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { projectTeamMembers, projects } from "@/lib/db/schema";
import { requireProjectEditor } from "@/lib/session";
import { logActivity } from "@/lib/audit";
import { err, ok, type ActionResult } from "@/lib/action-result";
import { TEAM_ROLES } from "@/lib/projects/team-roles";

const memberSchema = z.object({
  projectId: z.string().uuid(),
  id: z.string().uuid().optional(),
  role: z.enum(TEAM_ROLES),
  fullName: z.string().trim().min(2).max(255),
  phone: z.string().trim().max(50).nullable().optional(),
});

function refresh(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/projects");
}

/** Jamoa aʼzosini qöşiş (id yöq) yoki özgartiriş (id bor). */
export async function saveTeamMember(input: z.infer<typeof memberSchema>): Promise<ActionResult<{ id: string }>> {
  const me = await requireProjectEditor();
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) return err("invalid");
  const { projectId, id, role, fullName } = parsed.data;
  const phone = parsed.data.phone || null;

  let memberId = id;
  if (id) {
    const updated = await db
      .update(projectTeamMembers)
      .set({ role, fullName, phone })
      .where(and(eq(projectTeamMembers.id, id), eq(projectTeamMembers.projectId, projectId)))
      .returning({ id: projectTeamMembers.id });
    if (updated.length === 0) return err("not_found");
  } else {
    const [project] = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    if (!project) return err("not_found");
    const [last] = await db
      .select({ max: sql<number>`coalesce(max(${projectTeamMembers.orderIndex}), -1)` })
      .from(projectTeamMembers)
      .where(eq(projectTeamMembers.projectId, projectId));
    const [row] = await db
      .insert(projectTeamMembers)
      .values({ projectId, role, fullName, phone, orderIndex: Number(last?.max ?? -1) + 1 })
      .returning({ id: projectTeamMembers.id });
    memberId = row.id;
  }

  await logActivity({ userId: me.id, action: id ? "project.team_updated" : "project.team_added", entityType: "project", entityId: projectId, newValue: { role, fullName } });
  refresh(projectId);
  return ok({ id: memberId as string });
}

export async function removeTeamMember(projectId: string, id: string): Promise<ActionResult> {
  const me = await requireProjectEditor();
  if (!z.string().uuid().safeParse(id).success) return err("invalid");
  const removed = await db
    .delete(projectTeamMembers)
    .where(and(eq(projectTeamMembers.id, id), eq(projectTeamMembers.projectId, projectId)))
    .returning({ role: projectTeamMembers.role, fullName: projectTeamMembers.fullName });
  if (removed.length === 0) return err("not_found");
  await logActivity({ userId: me.id, action: "project.team_removed", entityType: "project", entityId: projectId, newValue: removed[0] });
  refresh(projectId);
  return ok();
}
