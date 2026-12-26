import { getTranslations } from "next-intl/server";
import { StateScreen } from "@/components/state-screen";
import { RetryButton } from "./retry-button";

export default async function OfflinePage() {
  const t = await getTranslations("offline");
  return (
    <StateScreen title={t("title")} text={t("subtitle")}>
      <RetryButton label={t("retry")} />
    </StateScreen>
  );
}
