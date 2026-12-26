import { NextResponse, type NextRequest } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { auth } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { sameOrigin } from "@/lib/same-origin";
import { isIncomingKey, MAX_UPLOAD_BYTES } from "@/lib/upload";

export const runtime = "nodejs";

/**
 * Katta faylni brauzerdan toğridan-toğri omborga yuklaş uçun qisqa muddatli ruxsat. Ruxsat faqat
 * `incoming/<uuid>` manziliga beriladi: boşqa fayllarni özgartirib yoki öqib bölmaydi.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!sameOrigin(req)) return NextResponse.json({ error: "bad_origin" }, { status: 403 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!rateLimit(`incoming:${session.user.id}`, 60, 60_000).allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  try {
    const result = await handleUpload({
      request: req,
      body: (await req.json()) as HandleUploadBody,
      onBeforeGenerateToken: async (pathname) => {
        if (!isIncomingKey(pathname)) throw new Error("bad_key");
        return { maximumSizeInBytes: MAX_UPLOAD_BYTES, validUntil: Date.now() + 60 * 60 * 1000 };
      },
    });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
}
