"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { installMoneyPrivacy } from "@/lib/privacy/money-privacy";
import { cn } from "@/lib/utils";

/**
 * Faqat egaga körinadigan "köz" tugmasi: sahifadagi barça pul summalarini yashiradi va qayta
 * oçadi. Holat brauzerda saqlanadi, sahifa qayta yuklanganda ham saqlanib qoladi.
 */
export function PrivacyToggle({ className }: { className?: string }) {
  const t = useTranslations("common.privacy");
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    // Inline skript allaqaçon örnatgan bölishi mumkin; bölmasa (mijoz navigatsiyasi) şu yerda örnatiladi.
    setHidden(installMoneyPrivacy(window).isOn());
  }, []);

  function toggle() {
    const api = installMoneyPrivacy(window);
    api.set(!api.isOn());
    setHidden(api.isOn());
  }

  const label = hidden ? t("show") : t("hide");
  return <Button iconOnly variant="ghost" icon={hidden ? IconEyeOff : IconEye} aria-pressed={hidden} aria-label={label} onClick={toggle} className={cn(hidden && "text-[var(--accent-text)]", className)} />;
}
