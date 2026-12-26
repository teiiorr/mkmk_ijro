import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { tasks } from "@/lib/db/schema";
import { canViewTask } from "@/server/queries/task-access";
import { isUuid } from "@/lib/tasks/attachments";

export const runtime = "nodejs";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return new NextResponse("unauthorized", { status: 401 });
  const { id } = await ctx.params;

  if (!isUuid(id)) return new NextResponse("not_found", { status: 404 });
  // Ruxsat: topşiriq sahifasi bilan bir xil qoida (canViewTask).
  const t = await db.select({ regNum: tasks.registrationNumber }).from(tasks).where(eq(tasks.id, id)).limit(1);
  if (t.length === 0) return new NextResponse("not_found", { status: 404 });
  const viewer = { id: session.user.id, email: session.user.email ?? "", position: session.user.position, departmentId: session.user.departmentId ?? null };
  if (!(await canViewTask(viewer, id))) return new NextResponse("forbidden", { status: 403 });

  const { buildTaskDocumentPdf } = await import("@/lib/pdf/task-document");
  const pdf = await buildTaskDocumentPdf(id);
  if (!pdf) return new NextResponse("not_found", { status: 404 });
  const filename = `topshiriq-${(t[0].regNum ?? id).replace(/[/]/g, "-")}.pdf`;
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
