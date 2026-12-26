import "server-only";
import uzLatn from "@/messages/uz-latn.json";
import uzCyrl from "@/messages/uz-cyrl.json";
import oz from "@/messages/oz.json";
import ru from "@/messages/ru.json";

/**
 * Ilova va tashkilot nomi uchun yagona manba: i18n (app.name, app.organizationName).
 * Tilsiz joylar (PDF blankalari, vCard, Excel, xatlar, 2FA, sahifa sarlavhasi) shu yerdan oladi,
 * UI esa joriy tildagi tarjimani ishlatadi. Nomni oʻzgartirish uchun faqat src/messages/*.json tahrirlanadi.
 */
export const APP_NAME: string = uzLatn.app.name;
export const ORG_NAME: string = uzLatn.app.organizationName;

const APP_NAMES: Record<string, string> = {
  "uz-latn": uzLatn.app.name,
  "uz-cyrl": uzCyrl.app.name,
  oz: oz.app.name,
  ru: ru.app.name,
};

/** Ilova nomi berilgan tilda; nomaʼlum tilda lotincha nom. */
export function appNameFor(locale: string): string {
  return APP_NAMES[locale] ?? APP_NAME;
}
