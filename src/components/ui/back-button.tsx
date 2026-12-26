"use client";
import { useTranslations } from "next-intl";
import { IconArrowLeft } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { useRouter } from "@/i18n/navigation";

/** Orqaga: oldingi sahifaga holati bilan qaytadi, tarix böş bölsa `fallbackHref` ga ötadi. */
export function BackButton({ fallbackHref, className }: { fallbackHref: string; className?: string }) {
  const t = useTranslations("common");
  const router = useRouter();
  return (
    <Button
      iconOnly
      variant="ghost"
      icon={IconArrowLeft}
      aria-label={t("back")}
      className={className}
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallbackHref))}
    />
  );
}
