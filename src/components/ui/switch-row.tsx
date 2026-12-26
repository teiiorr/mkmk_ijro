"use client";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Butun qator bosiladigan tumbler: çapda belgi, sarlavha va izoh, öngda almaşgiç.
 * Formalardagi «ha/yöq» sozlamalari uçun (loyiha boğlaş, fishka qöşiş va h.k.).
 */
export function SwitchRow({
  checked,
  onChange,
  icon,
  label,
  hint,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  icon?: ReactNode;
  label: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      aria-describedby={hint ? `${id}-hint` : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex w-full items-center justify-between gap-4 rounded-[var(--radius-control)] bg-[var(--surface-2)] px-4 py-3 text-left transition-colors duration-[var(--dur-ui)] hover:bg-[color-mix(in_oklab,var(--tint)_6%,var(--surface-2))] disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
    >
      <span className="flex min-w-0 items-center gap-3">
        {icon && (
          <span aria-hidden className="shrink-0 text-[var(--tint)] [&>svg]:size-5">
            {icon}
          </span>
        )}
        <span className="min-w-0">
          <span id={`${id}-label`} className="block text-sm font-semibold text-[var(--ink)]">
            {label}
          </span>
          {hint && (
            <span id={`${id}-hint`} className="block t-micro text-[var(--ink-3)]">
              {hint}
            </span>
          )}
        </span>
      </span>
      <span
        aria-hidden
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-[var(--dur-ui)]",
          checked ? "bg-[var(--tint)]" : "bg-[color-mix(in_oklab,var(--ink-3)_35%,transparent)]",
        )}
      >
        <span
          className={cn(
            "inline-block size-5 rounded-full bg-white shadow-[var(--shadow-raised)] transition-transform duration-[var(--dur-ui)]",
            checked ? "translate-x-[22px]" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}
