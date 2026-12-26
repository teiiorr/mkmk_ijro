import "server-only";
import type { Position } from "@/lib/db/schema";
import { isOwner, parseEmailList } from "./owner";
import { canUserEditProjects, hasGrant } from "./grants";

/** Studiyalar bölimini asli boşqara oladigan lavozimlar. */
const MANAGER_POSITIONS: Position[] = ["direktor", "orinbosar", "koordinator", "bolim_boshligi"];

/**
 * Lavozimidan qatʼi nazar Studiyalar bölimiga kiritilgan qöşimça foydalanuvçilar
 * (ID böyiça) — `.env` dagi `CONTRACTOR_MANAGER_USER_IDS` (vergul bilan ajratilgan UUID'lar).
 * Böş bölsa, qöşimça boşqaruvçi yöq: faqat lavozim va egasi qoidasi amal qiladi.
 */
const CONTRACTOR_MANAGER_USER_IDS: readonly string[] = parseEmailList(process.env.CONTRACTOR_MANAGER_USER_IDS);

type ContractorUser = { id: string; email: string | null | undefined; position: Position };

/**
 * Studiyalar bölimini töliq boşqaruvçilar — köra, yoza va moderatsiya qila oladi.
 * Platforma egasi bu töplamga har doim kiradi.
 */
export function isContractorManager(user: ContractorUser): boolean {
  return (
    isOwner(user.email) ||
    MANAGER_POSITIONS.includes(user.position) ||
    CONTRACTOR_MANAGER_USER_IDS.includes(user.id.toLowerCase())
  );
}

/**
 * Studiya suhbatlarini KÖRA oladigan tomon: boşqaruvçilar, hamda egasi maxsus
 * `contractors.chat_read` huquqini bergan xodimlar. Bu huquq faqat öqiş uçun —
 * yozish/öçirish boşqaruvçilarga qoladi.
 */
export async function canViewContractorChats(user: ContractorUser): Promise<boolean> {
  if (isContractorManager(user)) return true;
  return hasGrant(user.id, "contractors.chat_read");
}

/**
 * Suhbatdagi istalgan xabarni öçira oladigan (moderatsiya) tomonni aniqlaydi.
 * `deleteProjectMessage` server nazorati bilan bir xil: egasi, loyiha muharriri
 * yoki `projects.edit` grantiga ega xodim. Muallif öz xabarini baribir öçiradi.
 */
export async function canModerateContractorChats(user: ContractorUser): Promise<boolean> {
  return canUserEditProjects(user);
}
