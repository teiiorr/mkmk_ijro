"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateFishkaNextNumber } from "@/server/actions/fishka";
import type { FishkaSeries } from "@/lib/tasks/fishka-format";

/** Egasi paneli: seriyadagi keyingi hujjatga beriladigan fishka raqami (registr hisoblagiçi). */
export function FishkaCounter({ series, next }: { series: FishkaSeries; next: number }) {
  const t = useTranslations();
  const [value, setValue] = useState(String(next));
  const [current, setCurrent] = useState(next);
  const [pending, start] = useTransition();
  const parsed = Number.parseInt(value, 10);
  const changed = Number.isFinite(parsed) && parsed !== current;

  function save() {
    start(async () => {
      const r = await updateFishkaNextNumber(series, parsed);
      if (!r.ok) {
        toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.invalid"));
        return;
      }
      setCurrent(r.next);
      setValue(String(r.next));
      toast.success(t("owner.fishka.saved", { number: r.next }));
    });
  }

  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed) save();
      }}
    >
      <label className="flex min-w-0 flex-col gap-1.5 sm:w-56">
        <span className="text-sm font-semibold text-[var(--ink)]">{t(`owner.fishka.label.${series}`)}</span>
        <Input
          inputMode="numeric"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D+/g, "").slice(0, 6))}
          className="tabular-nums"
          aria-describedby={`fishka-counter-hint-${series}`}
        />
      </label>
      <Button type="submit" disabled={!changed || pending} className="h-[var(--input-h)] sm:w-auto">
        {t("common.save")}
      </Button>
      <p id={`fishka-counter-hint-${series}`} className="t-small text-[var(--ink-3)] sm:ml-2 sm:self-center">
        {t(`owner.fishka.hint.${series}`)}
      </p>
    </form>
  );
}
