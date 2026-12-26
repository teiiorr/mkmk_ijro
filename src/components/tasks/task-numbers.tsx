"use client";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { fishkaLabel } from "@/lib/tasks/fishka-format";

/**
 * Fishka raqamlari ro'yxat qatorida yirik va qalin: xatlar shu raqamlar bilan tartiblanadi va
 * qidiriladi, sarlavhadan oldin ko'zga tashlanishi kerak ("Fishka №765", "XDFU №34").
 */
export function TaskNumbers({
  fishka,
  className,
}: {
  fishka?: readonly { s: string; n: number }[] | null;
  className?: string;
}) {
  const t = useTranslations();
  if (!fishka?.length) return null;
  return (
    <div className={cn("flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-0.5 text-[1.0625rem] font-bold leading-tight tabular-nums text-[var(--tint)]", className)}>
      {fishka.map((f) => (
        <span key={`${f.s}-${f.n}`} className="shrink-0">
          {fishkaLabel(t, f.s, f.n)}
        </span>
      ))}
    </div>
  );
}
