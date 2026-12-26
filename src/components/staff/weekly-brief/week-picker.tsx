"use client";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui-biib/Button";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { cn } from "@/lib/utils";

/** Hafta tanlaş: oldingi, keyingi va oxirgi 12 hafta röyxati. Tugamagan haftaga ötib bölmaydi. */
export function WeekPicker({
  week,
  options,
  prevWeek,
  nextWeek,
}: {
  week: string;
  options: { value: string; label: string }[];
  prevWeek: string;
  nextWeek: string | null;
}) {
  const t = useTranslations("staffX.weeklyBrief");
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (w: string | null) => {
    if (w && w !== week) start(() => router.push(`/reports/weekly?week=${w}`));
  };

  return (
    <div className={cn("flex w-full min-w-0 items-center gap-2 transition-opacity sm:w-auto", pending && "opacity-60")} aria-busy={pending}>
      <Button variant="glass" icon={IconChevronLeft} iconOnly aria-label={t("prevWeek")} onClick={() => go(prevWeek)} />
      <div className="min-w-0 flex-1 sm:w-56 sm:flex-none">
        <NativeSelect value={week} onChange={(e) => go(e.target.value)} aria-label={t("week")} className="tabular-nums">
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </NativeSelect>
      </div>
      <Button variant="glass" icon={IconChevronRight} iconOnly aria-label={t("nextWeek")} disabled={!nextWeek} onClick={() => go(nextWeek)} />
    </div>
  );
}
