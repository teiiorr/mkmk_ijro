"use client";
import { useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { Choice } from "@/components/ui-biib/Choice";
import { setLanguagePreference } from "@/server/actions/settings";

const LABEL: Record<AppLocale, string> = {
  "uz-latn": "Oʻzbekcha",
  "uz-cyrl": "Ўзбекча",
  oz: "Özbekça (yangi)",
  ru: "Русский",
};
const LANGUAGES = routing.locales.map((value) => ({ value, label: LABEL[value] }));

/**
 * Til tanlaş: bitta bosiş bilan almaşadi, tasdiqlaş yöq. Tanlov NEXT_LOCALE kukisiga (1 yil) va
 * bazadagi languagePreference'ga yoziladi: brauzer yoki qurilma almaşsa ham til eslab qolinadi.
 */
export function LanguageChips() {
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const locale = useLocale() as AppLocale;
  const t = useTranslations();
  const [pending, startTransition] = useTransition();

  function pick(next: AppLocale) {
    if (next === locale) return;
    try {
      document.cookie = `NEXT_LOCALE=${next};path=/;max-age=${60 * 60 * 24 * 365};samesite=lax${location.protocol === "https:" ? ";secure" : ""}`;
    } catch {}
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { locale: next });
      void setLanguagePreference(next).catch(() => {});
    });
  }

  return <Choice label={t("settings.language")} items={LANGUAGES} value={locale} onChange={pick} disabled={pending} />;
}
