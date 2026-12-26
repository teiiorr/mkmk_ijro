"use client";
import { cn } from "@/lib/utils";
import { Line } from "./Line";

/** Bir neçta tugmadan bittasini tanlaş: til, mavzu. Bosilişi bilan işlaydi. */
export function Choice<T extends string>({
  label,
  items,
  value,
  onChange,
  disabled,
  className,
}: {
  label: string;
  items: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} aria-busy={disabled} className={cn("grid grid-cols-2 gap-2", className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(item.value)}
            className="chip pressable h-12 min-w-0 justify-center px-2"
          >
            <Line>{item.label}</Line>
          </button>
        );
      })}
    </div>
  );
}
