"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { StateScreen } from "@/components/state-screen";
import { ButtonSpinner } from "@/components/ui-biib/ButtonSpinner";

/** Texnik işlar ekrani: tizim qayta oçilganda foydalanuvçi özi qaytib kiradi. */
export function MaintenanceScreen() {
  const t = useTranslations("maintenance");
  useEffect(() => {
    const id = window.setTimeout(() => {
      window.location.href = "/";
    }, 12_000);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <StateScreen title={t("title")} text={t("text")}>
      <ButtonSpinner size={28} />
    </StateScreen>
  );
}
