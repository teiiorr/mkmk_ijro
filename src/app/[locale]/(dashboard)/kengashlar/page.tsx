import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

/** /kengashlar → /kengashlar/ekspert: bölimning öz bosh sahifasi yöq (aks holda 404). */
export default async function CouncilsIndexPage() {
  const locale = (await getLocale()) as AppLocale;
  redirect({ href: "/kengashlar/ekspert", locale });
}
