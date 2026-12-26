import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { canViewContractorChats } from "@/lib/permissions/contractors";
import { canSeeEmployees } from "@/lib/permissions/employees";
import { globalSearch } from "@/server/queries/search";

export const runtime = "nodejs";

// Global qidiruv — faqat ichki xodimlar uchun (studiyalar alohida portalda). Bölimga kirişi
// yöqlarga uning natijasi ham körsatilmaydi.
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return new NextResponse("unauthorized", { status: 401 });
  if (session.user.position === "kontragent") return new NextResponse("forbidden", { status: 403 });

  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 100);
  const results = await globalSearch(q, {
    studios: await canViewContractorChats(session.user),
    employees: canSeeEmployees(session.user),
  });
  return NextResponse.json({ results });
}
