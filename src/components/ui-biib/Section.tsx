import * as React from "react";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { IconArrowRight } from "@tabler/icons-react";
import { Line } from "./Line";

/** Bölim: sarlavha çapda, amal öngda (bitta qatorda), «Barchasi» havolasi öngda, kartadan keyin. */
export function Section({
  title,
  meta,
  action,
  seeAllHref,
  seeAllLabel,
  headingLevel = 2,
  className,
  children,
}: {
  title?: string;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  seeAllHref?: string;
  seeAllLabel?: React.ReactNode;
  headingLevel?: 2 | 3;
  className?: string;
  children: React.ReactNode;
}) {
  const H = (headingLevel === 3 ? "h3" : "h2") as "h2" | "h3";
  return (
    <section className={cn("min-w-0", className)}>
      {(title || action) && (
        <div className="mb-3.5 flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-baseline gap-x-2.5">
            {title && <Line as={H} className="t-h2">{title}</Line>}
            {meta != null && <span className="shrink-0 tabular-nums text-[var(--ink-3)]">{meta}</span>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
      {seeAllHref && (
        <div className="mt-4 flex justify-end">
          <Link href={seeAllHref} className="link inline-flex min-h-11 items-center gap-1.5">
            {seeAllLabel}
            <IconArrowRight className="size-[18px]" aria-hidden />
          </Link>
        </div>
      )}
    </section>
  );
}
