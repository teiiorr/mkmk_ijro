import { getTranslations } from "next-intl/server";
import { IconBrandInstagram, IconBrandTelegram, IconCertificate, IconInfoCircle, IconPhone, IconScale } from "@tabler/icons-react";
import { InfoRow } from "@/components/projects/info-row";
import { Disclosure } from "@/components/ui-biib/Disclosure";

/** Dastur muallifi haqida: mualliflik va intellektual mulk eslatmasi, aloqa. */
export async function DeveloperCard() {
  const t = await getTranslations();
  return (
    <Disclosure title={t("developer.title")} icon={IconInfoCircle}>
      <div className="flex flex-col gap-4 text-[var(--ink-2)]">
        <p className="text-[var(--ink)]">{t("developer.p1")}</p>
        <p>{t("developer.p2")}</p>
        <p>{t("developer.p3")}</p>
        <p>{t("developer.contacts")}</p>
        <ul className="split-list overflow-hidden">
          <InfoRow icon={IconBrandTelegram} label="Telegram" value="@B_D_Murodkhojaev" href="https://t.me/B_D_Murodkhojaev" newTab />
          <InfoRow icon={IconBrandInstagram} label="Instagram" value="@teiior" href="https://instagram.com/teiior" newTab />
          <InfoRow icon={IconPhone} label={t("common.phone")} value="+998 88 464 96 69" href="tel:+998884649669" />
          <InfoRow icon={IconCertificate} label="DGU 68862" value={t("developer.cert")} href="/guvohnoma-dgu-68862.pdf" newTab />
          <InfoRow icon={IconScale} label="Lex.uz" value={t("developer.lex")} href="https://lex.uz/uz/docs/-1022944" newTab />
        </ul>
      </div>
    </Disclosure>
  );
}
