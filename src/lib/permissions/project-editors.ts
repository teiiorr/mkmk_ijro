import { isOwner, parseEmailList } from "./owner";

/**
 * Loyiha va bosqiçlarni yaratiş / tahrirlaş / öçiriş huquqiga ega xodimlar — `.env` dagi
 * `PROJECT_EDITOR_EMAILS` (vergul bilan ajratilgan TÖLIQ email'lar). Qolganlar loyihalarni
 * faqat köradi; huquqni platforma egasi interfeys orqali (`projects.edit` imkoniyati) ham
 * bera oladi. Platforma egasi (`OWNER_EMAILS`) ham har doim muharrir hisoblanadi.
 * Familiya böyiça moslaştiriş ataylab yöq: boşqa xodim bilan familiyadoş
 * bölgan odam avtomatik huquq olmasligi kerak.
 */
const PROJECT_EDITOR_EMAILS = new Set(parseEmailList(process.env.PROJECT_EDITOR_EMAILS));

function normalize(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function canEditProjects(email: string | null | undefined): boolean {
  const e = normalize(email);
  return !!e && (isOwner(e) || PROJECT_EDITOR_EMAILS.has(e));
}

/**
 * Loyiha darajasidagi hujjat panellarini — "Loyiha bo'yicha tahlil" + "Xalqaro
 * tajriba" — QÖŞIŞga ruxsat etilgan qöşimça xodimlar (muharrirlar va platforma
 * egasidan taşqari). Ular yuklay oladi, biroq öçira olmaydi (öçiriş faqat muharrirlarga qoladi).
 */
const PROJECT_DOC_UPLOADER_EMAILS = new Set(parseEmailList(process.env.PROJECT_DOC_UPLOADER_EMAILS));

export function canUploadProjectDocs(email: string | null | undefined): boolean {
  const e = normalize(email);
  return !!e && (isOwner(e) || PROJECT_EDITOR_EMAILS.has(e) || PROJECT_DOC_UPLOADER_EMAILS.has(e));
}

/**
 * Pul körinişi. Byudjetlar va tölov summalari (raqamlarda) FAQAT şu belgilangan
 * allowlist'ga (muharrirlar + platforma egasi) körsatiladi; qolganlar örniga {@link MONEY_MASK} ni köradi. Yagona
 * istisno — boşqaruv panelidagi "To'lovlar ko'rinishi" kartasi, u öz kengroq
 * auditoriyasini saqlaydi (direktor + Moliya bölimi + bölim boşliqlari).
 */
export function canViewMoney(email: string | null | undefined): boolean {
  return canEditProjects(email);
}

/** Pul köriş huquqiga ega bölmagan foydalanuvçilar uçun byudjet/summa örniga körsatiladigan öringazar. */
export const MONEY_MASK = "***";
