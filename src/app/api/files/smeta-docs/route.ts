import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { smetaArchiveFiles, smetaArchiveSessions } from "@/lib/db/schema";
import { storeStream, isForbiddenExt, deleteFileByUrl } from "@/lib/upload";
import { logActivity } from "@/lib/audit";
import { COUNCIL_MANAGERS } from "@/lib/councils/expert-archive";

export const runtime = "nodejs";

const MANAGERS = new Set<string>(COUNCIL_MANAGERS);

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

/**
 * Smeta komissiyasi arxivining istalgan soniga bitta faylni oqim bilan yuklaydi.
 * Server amali emas: majlis skanlari 30–60 MB böladi, amal tanasi esa 30 MB bilan çeklangan.
 * Fayl manifest fayllari yonida (smeta-docs/<son>/) saqlanadi va /api/smeta-docs orqali beriladi.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!MANAGERS.has(session.user.position)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!sameOrigin(req)) return NextResponse.json({ error: "bad_origin" }, { status: 403 });

  const params = req.nextUrl.searchParams;
  const number = Number(params.get("number"));
  const name = (params.get("name") ?? "").trim();
  if (!Number.isInteger(number) || number < 1 || number > 9999 || !name) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  if (isForbiddenExt(name)) return NextResponse.json({ error: "ext_forbidden" }, { status: 400 });

  const declared = Number(req.headers.get("content-length"));
  let stored;
  try {
    stored = await storeStream(req.body, {
      fileName: name,
      subdir: `smeta-docs/${number}`,
      mimeType: req.headers.get("content-type"),
      declaredSize: Number.isFinite(declared) && declared > 0 ? declared : null,
    });
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    const known = code === "file_too_large" || code === "file_empty" || code === "ext_forbidden";
    return NextResponse.json({ error: known ? code : "upload_failed" }, { status: known ? 400 : 500 });
  }

  try {
    // Manifestdagi songa (1–30) birinçi qöşilgan faylda ham qator kerak: fayllar unga bog'lanadi.
    await db.insert(smetaArchiveSessions).values({ number, createdByUserId: session.user.id }).onConflictDoNothing();
    await db.insert(smetaArchiveFiles).values({
      sessionNumber: number,
      fileUrl: stored.url,
      fileName: stored.originalName.slice(0, 255),
      fileSize: stored.size,
      uploadedByUserId: session.user.id,
    });
  } catch {
    // Yozuvsiz fayl diskda qolmasin.
    await deleteFileByUrl(stored.url);
    return NextResponse.json({ error: "upload_failed" }, { status: 500 });
  }

  await logActivity({
    userId: session.user.id,
    action: "smeta_archive.file_added",
    entityType: "smeta_archive_session",
    newValue: { number, file: stored.originalName },
  });
  revalidatePath("/kengashlar/smeta");
  return NextResponse.json({ ok: true });
}
