import type { ComponentPropsWithoutRef } from "react";
import { IconChevronDown } from "@tabler/icons-react";
import { cx } from "@/lib/cx";
import { INPUT_CLASS } from "./Input";

/** Telefonning öz tanlagiçi oçiladigan röyxat: eng odatiy va eng silliq yöl. */
export function NativeSelect({ className, children, ...rest }: ComponentPropsWithoutRef<"select">) {
  return (
    <span className="relative block">
      <select className={cx(INPUT_CLASS, "h-[var(--input-h)] cursor-pointer appearance-none truncate pl-3.5 pr-9", className)} {...rest}>
        {children}
      </select>
      <IconChevronDown aria-hidden className="pointer-events-none absolute right-2.5 top-1/2 size-5 -translate-y-1/2 text-ink-3" />
    </span>
  );
}
