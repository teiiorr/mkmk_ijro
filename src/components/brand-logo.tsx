import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/**
 * Tashkilot logotipi (src/styles/logo.css). `row`: yölbars va yozuv bir qatorda (sarlavha),
 * `column`: yölbars yozuv ustida (kiriş va yuklaniş ekrani). Rangni mavzu beradi, şakl özgarmaydi.
 */
export function BrandLogo({ variant = "row", className }: { variant?: "row" | "column"; className?: string }) {
  const t = useTranslations("app");
  return <span role="img" aria-label={t("organizationName")} data-variant={variant} className={cn("brand-mark", className)} />;
}
