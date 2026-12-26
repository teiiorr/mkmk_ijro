import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { cleanIncoming } from "@/lib/upload";
import { runDailyJobs } from "../../../../../scripts/daily-jobs";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Sirni doimiy vaqtda soliştiradi: javob vaqtiga qarab taxmin qilib bölmaydi. */
function isAuthorized(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header ?? "");
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/**
 * Vercel Cron: kunlik eslatmalar va tozalaş, serverdagi `pnpm worker` bilan bir xil. Vercel sörovga
 * `Authorization: Bearer <CRON_SECRET>` qöşadi; CRON_SECRET berilmagan bölsa, manzil yopiq.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !isAuthorized(req.headers.get("authorization"), secret)) return new NextResponse("unauthorized", { status: 401 });
  const results = await runDailyJobs(db);
  const incoming = await cleanIncoming().catch(() => null);
  return NextResponse.json({ ok: true, results: { ...results, "incoming-files": incoming } });
}
