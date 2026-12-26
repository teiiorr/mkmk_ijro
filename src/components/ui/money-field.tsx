"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Field } from "@/components/ui-biib/Field";
import { MoneyInput } from "@/components/ui/money-input";
import { moneyText } from "@/lib/money-text";

/** Summa maydoni: yozilgan son ostida öqilişi çiqib turadi ("10,8 mlrd soʻm"), nol sonida adaşmaslik uçun. */
export function MoneyField({
  id,
  label,
  value,
  onValueChange,
  hint,
  required,
}: {
  id: string;
  label: ReactNode;
  value: string;
  onValueChange: (raw: string) => void;
  hint?: ReactNode;
  required?: boolean;
}) {
  const t = useTranslations();
  const amount = Number(value);
  return (
    <Field id={id} label={label} required={required} hint={amount >= 1000 ? <span className="font-medium text-[var(--ink)]">{moneyText(t, amount)}</span> : hint}>
      {(control) => <MoneyInput {...control} value={value} onValueChange={onValueChange} autoComplete="off" placeholder="0" />}
    </Field>
  );
}
