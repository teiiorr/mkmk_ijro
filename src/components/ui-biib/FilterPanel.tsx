"use client";
import { useId, useState, type ReactNode } from "react";
import { IconAdjustmentsHorizontal, IconX } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";

/** Qidiruv va filtrlar. Telefonda filtr maydonlari bitta tugma ostida yigʻiladi, keng ekranda doim oçiq turadi. */
export function FilterPanel({
  label,
  resetLabel,
  count,
  onReset,
  search,
  children,
}: {
  label: string;
  resetLabel: string;
  /** Tanlangan filtrlar soni. */
  count: number;
  onReset: () => void;
  search?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const toggle = { "aria-expanded": open, "aria-controls": id, onClick: () => setOpen((v) => !v) };
  return (
    <div className="flex w-full min-w-0 flex-col gap-3">
      <div className={cn("flex items-center gap-2", !search && "justify-end sm:hidden")}>
        {search && <div className="min-w-0 flex-1">{search}</div>}
        {search ? (
          <Button variant="glass" icon={IconAdjustmentsHorizontal} iconOnly aria-label={label} className="sm:hidden" data-active={count > 0 || undefined} {...toggle} />
        ) : (
          <Button variant="glass" icon={IconAdjustmentsHorizontal} className="sm:hidden" {...toggle}>
            {count > 0 ? `${label}: ${count}` : label}
          </Button>
        )}
      </div>
      <div id={id} className={cn("grid grid-cols-1 items-end gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-4", open ? "menu-in" : "max-sm:hidden")}>
        {children}
        {count > 0 && (
          <Button variant="ghost" icon={IconX} onClick={onReset} className="justify-self-end">
            {resetLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
