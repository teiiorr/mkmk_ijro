import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral" | "ink";

/** Holat plaşkasi: ikki burçagi qiyilgan, yaxlit rangli (`.tag-plate`, ui.css). Dumaloq yorliq emas. */
export function Status({ tone = "neutral", className, children }: { tone?: StatusTone; className?: string; children: ReactNode }) {
  return (
    <span data-tone={tone} className={cn("tag-plate", className)}>
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
}
