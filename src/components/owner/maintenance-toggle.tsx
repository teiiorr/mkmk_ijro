"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Rows } from "@/components/ui-biib/Rows";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { SwitchRow } from "@/components/ui/switch-row";
import { setMaintenanceMode } from "@/server/actions/maintenance";

/** Texnik pauza: yoqilsa, egasidan boşqa hamma texnik sahifani köradi. */
export function MaintenanceToggle({ initialOn }: { initialOn: boolean }) {
  const t = useTranslations("owner.maintenance");
  const router = useRouter();
  const confirm = useConfirm();
  const [on, setOn] = useState(initialOn);
  const [pending, start] = useTransition();

  async function toggle(next: boolean) {
    if (next && !(await confirm({ title: t("confirmTitle"), description: t("confirmOn"), confirmLabel: t("turnOn") }))) return;
    setOn(next);
    start(async () => {
      try {
        await setMaintenanceMode(next);
        toast.success(next ? t("turnedOn") : t("turnedOff"));
        router.refresh();
      } catch {
        setOn(!next);
        toast.error(t("error"));
      }
    });
  }

  return (
    <Rows>
      <SwitchRow label={t("label")} hint={on ? t("onHint") : t("offHint")} checked={on} onChange={(next) => void toggle(next)} disabled={pending} />
    </Rows>
  );
}
