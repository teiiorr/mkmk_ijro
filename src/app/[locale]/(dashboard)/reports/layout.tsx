import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { isOwner } from "@/lib/permissions/owner";
import { canViewWeeklyBrief } from "@/lib/reports/weekly-brief-core";

/**
 * /reports boʻlimiga kirish: direktor, oʻrinbosar, koordinator, boʻlim boshligʻi va platforma egasi.
 * Qolganlar /dashboard ga qaytariladi (har bir sahifa ham oʻzi qayta tekshiradi).
 */
export default async function ReportsLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser();
  if (!canViewWeeklyBrief(me.position, isOwner(me.email))) redirect("/dashboard");
  return children;
}
