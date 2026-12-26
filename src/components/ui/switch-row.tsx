"use client";
import { useId, type ReactNode } from "react";
import { Line } from "@/components/ui-biib/Line";

/** Yoqiladigan sozlama: karta içidagi qator, istalgan joyi bosiladi. `Rows` içida işlatiladi. */
export function SwitchRow({
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <li>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="-mx-5 flex min-h-[4.25rem] w-[calc(100%+2.5rem)] items-center gap-4 px-5 py-2.5 text-left transition-colors active:bg-[var(--glass)] sm:-mx-6 sm:w-[calc(100%+3rem)] sm:px-6 [@media(hover:hover)]:hover:bg-[var(--glass)]"
      >
        <span className="min-w-0 flex-1">
          <span id={`${id}-label`}><Line className="font-medium text-[var(--ink)]">{label}</Line></span>
          {hint && <span id={`${id}-hint`} className="block text-balance t-small text-[var(--ink-3)]">{hint}</span>}
        </span>
        <span aria-hidden className="switch" />
      </button>
    </li>
  );
}
