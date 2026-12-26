"use client";
import { useTranslations } from "next-intl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WORK_TYPE_DEFAULT, WORK_TYPE_SEEDS } from "@/lib/tasks/task-types";

// Radix Select böş qiymatni qabul qilmaydi: "standart ibora" uçun belgi.
const DEFAULT = "__default";
const ITEM = "whitespace-normal leading-snug";

/**
 * "Ish turi": faqat röyxatdan tanlanadi. "Standart" tanlansa qiymat böş va fishkada
 * namunadagi ibora çiqadi. Oldin qölda yozilgan matnli topşiriq tahrirlansa, öşa matn
 * ham röyxatda turadi: boşqasi tanlanmaguncha yöqolmaydi.
 */
export function WorkTypeField({
  id,
  name,
  value,
  onChange,
  disabled,
}: {
  id?: string;
  /** Berilsa, qiymat formaga yaşirin input orqali tuşadi (FormData bilan işlaydigan formalar). */
  name?: string;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations();
  const options = value && !WORK_TYPE_SEEDS.includes(value) ? [...WORK_TYPE_SEEDS, value] : WORK_TYPE_SEEDS;

  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <Select value={value || DEFAULT} onValueChange={(v) => onChange(v === DEFAULT ? "" : v)} disabled={disabled}>
        <SelectTrigger id={id} aria-label={t("tasks.fields.workType")}>
          <SelectValue />
        </SelectTrigger>
        {/* Röyxat trigger kengligida: uzun iboralar ekrandan çiqib ketmay, keyingi qatorga ötadi. */}
        <SelectContent className="w-[var(--radix-select-trigger-width)]">
          <SelectItem value={DEFAULT} className={ITEM}>
            <span className="text-[var(--ink-3)]">{t("tasks.fields.workTypeDefault")}:</span> {WORK_TYPE_DEFAULT}
          </SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o} className={ITEM}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}
