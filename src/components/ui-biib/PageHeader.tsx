import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Line } from "./Line";

/** Bundan uzun nom tor joyda kiçikroq harfda: uç qatordan oşmasin. */
const LONG_TITLE = 22;

/**
 * Sahifa sarlavhasi: çapda nom, öngda amallar, eng asosiy amal eng öngda. Nom aylanmaydi va
 * kesilmaydi: uzun bölsa pastga davom etadi, tugmalar birinçi qator yonida qoladi. Joy tor bölsa
 * (telefon, planşet) ikkinçi qator: çapda `subtitle`, öngda `status`. Keng joyda ikkalasi nom yonida.
 */
export function PageHeader({
  title,
  subtitle,
  status,
  back,
  media,
  actions,
  tools,
  className,
}: {
  title: string;
  subtitle?: string;
  status?: ReactNode;
  back?: ReactNode;
  /** Nom oldidagi kiçik rasm: logotip yoki surat. */
  media?: ReactNode;
  actions?: ReactNode;
  /** Filtr yoki almaştirgiçlar: alohida qatorda, butun kenglikda. */
  tools?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("@container mb-5 sm:mb-6", className)}>
      <div className="flex items-start gap-2 sm:gap-4">
        {back && <div className="-ml-3 -mr-1 shrink-0 sm:-mr-3">{back}</div>}
        {media && <div className="mr-1 flex h-12 shrink-0 items-center">{media}</div>}
        <h1 className="page-title" data-long={title.length > LONG_TITLE || undefined}>{title}</h1>
        {status && <div className="hidden h-12 shrink-0 items-center @3xl:flex">{status}</div>}
        {subtitle && <Line className="hidden max-w-60 shrink-0 leading-[48px] text-[var(--ink-2)] @3xl:block">{subtitle}</Line>}
        {actions && <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {(status || subtitle) && (
        <div className="mt-1 flex min-h-7 items-center justify-between gap-3 text-[var(--ink-2)] @3xl:hidden">
          {subtitle && <Line>{subtitle}</Line>}
          {status && <div className="shrink-0">{status}</div>}
        </div>
      )}
      {tools && <div className="mt-4 flex flex-wrap items-center gap-2">{tools}</div>}
    </header>
  );
}
