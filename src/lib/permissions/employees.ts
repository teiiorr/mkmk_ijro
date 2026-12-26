import { isOwner, parseEmailList } from "./owner";

/**
 * "Xodimlar" bölimi (röyxat, xodim kartasi, yangi xodim, eksportlar, xodim hujjatlari).
 * Odatda direktor, örinbosar va HR uçun oçiq. `.env` dagi `EMPLOYEES_SECTION_EMAILS`
 * töldirilsa, bölim lavozimidan qatʼi nazar faqat şu email'larga qoladi. Platforma egasi
 * har doim kiradi. Sof modul (DB yöq), istalgan joyda import qiliş xavfsiz.
 */
const EMPLOYEES_SECTION_EMAILS = new Set(parseEmailList(process.env.EMPLOYEES_SECTION_EMAILS));
const EMPLOYEES_SECTION_POSITIONS: ReadonlySet<string> = new Set(["direktor", "orinbosar", "hr"]);

export function canSeeEmployees(user: { email?: string | null; position?: string | null } | null | undefined): boolean {
  const email = (user?.email ?? "").trim().toLowerCase();
  if (!email) return false;
  if (isOwner(email)) return true;
  if (EMPLOYEES_SECTION_EMAILS.size > 0) return EMPLOYEES_SECTION_EMAILS.has(email);
  return EMPLOYEES_SECTION_POSITIONS.has(user?.position ?? "");
}
