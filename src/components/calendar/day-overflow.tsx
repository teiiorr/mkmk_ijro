"use client";
import type { ReactNode } from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";

/**
 * Katakka sigmagan kun hodisalari: "+N" bosilsa, öşa uslubdagi katakçalar oynada çiqadi.
 * Topşiriqlar köp kunlarda (devonxona) yaşirin qolib ketmasin.
 */
export function DayOverflow({ count, dayLabel, label, children }: { count: number; dayLabel: string; label: string; children: ReactNode }) {
  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger
        aria-label={label}
        className={cn(
          "w-full cursor-pointer rounded-[var(--radius-s)] px-1.5 py-0.5 text-left t-micro font-medium tabular-nums text-[var(--ink-3)]",
          "transition-colors duration-[var(--dur-ui)] ease-[var(--ease-ui)]",
          "hover:bg-[var(--surface-2)] hover:text-[var(--ink)]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tint)]",
        )}
      >
        +{count}
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            "z-50 flex w-[16rem] max-w-[85vw] flex-col gap-1 overflow-y-auto overscroll-contain p-2",
            "max-h-[min(24rem,var(--radix-popover-content-available-height))]",
            "rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-2)]",
          )}
        >
          <div className="px-0.5 pb-1 t-micro tabular-nums text-[var(--ink-3)]">{dayLabel}</div>
          {children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
