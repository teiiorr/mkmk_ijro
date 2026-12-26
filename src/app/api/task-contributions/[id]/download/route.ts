import { NextRequest, NextResponse } from "next/server";
import { contentDisposition } from "@/lib/app-shell";
import { downloadMime } from "@/lib/files/file-kind";
import { fileStream } from "@/lib/internal-docs/serve";
import { loadContributionForViewer } from "@/lib/tasks/contribution-serve";

export const runtime = "nodejs";

/** Yordam faylini asl nomi bilan yuklab oliş (yuboruvçi va qabul qiluvçi). */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const r = await loadContributionForViewer(id);
  if (r.status !== 200) return new NextResponse(null, { status: r.status });
  const name = r.contribution.fileName;
  const headers = new Headers();
  headers.set("Content-Type", downloadMime(name));
  headers.set("Content-Length", String(r.file.size));
  headers.set("Content-Disposition", contentDisposition("attachment", name, req.headers.get("user-agent")));
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  return new NextResponse(fileStream(r.file.path), { headers });
}
