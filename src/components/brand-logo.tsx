import { useTranslations } from "next-intl";
import { IconChecklist } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/**
 * Tashkilot logotipi: belgi + nom. Balandlik className orqali beriladi (masalan, "h-12").
 * Nom i18n dagi app.organizationName dan olinadi. Haqiqiy logotip tayyor bölganda belgi örniga
 * <img src="/brand-mark.png" ... /> qöyiladi (töq mavzu uçun alohida variant bölsa `dark:` bilan).
 */
export function BrandLogo({ className }: { className?: string }) {
  const t = useTranslations("app");
  const name = t("organizationName");
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2.5 sm:gap-3", className)} role="img" aria-label={name}>
      <span aria-hidden className="grid aspect-square h-[72%] shrink-0 place-items-center rounded-[var(--radius-control)] bg-[var(--tint)] text-white">
        <IconChecklist className="size-[62%]" />
      </span>
      <span aria-hidden className="brand-name min-w-0 truncate text-[13px] sm:text-[17px]">
        {name}
      </span>
    </span>
  );
}
