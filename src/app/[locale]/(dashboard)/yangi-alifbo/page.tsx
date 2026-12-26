import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { AlphabetConverter } from "@/components/yangi-alifbo/alphabet-converter";

/** Yangi alifbo: Word faylni kirill yoki eski lotindan yangi lotin alifbosiga ögiriş. */
export default async function YangiAlifboPage() {
  const t = await getTranslations();
  return (
    <div>
      <PageHeader title={t("nav.yangiAlifbo")} />
      <AlphabetConverter />
    </div>
  );
}
