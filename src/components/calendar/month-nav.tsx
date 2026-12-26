import type { ReactNode } from "react";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Link } from "@/i18n/navigation";
import { Heading } from "@/components/ui-biib/Heading";
import { Button } from "@/components/ui-biib/Button";

// Oy öqlari: ghost kvadrat boşqaruv (BackButton bilan bir uslub).
export const ARROW_CLASS =
  "grid size-10 shrink-0 place-items-center rounded-[var(--radius-control)] text-[var(--ink-2)] transition-colors duration-[var(--dur-ui)] ease-[var(--ease-ui)] [@media(hover:hover)]:hover:bg-[var(--surface-2)] [@media(hover:hover)]:hover:text-[var(--ink)] active:scale-95";

/** Oy sarlavhasi va havolali navigatsiya (?month=YYYY-MM): server sahifalari uçun. */
export function MonthNav({
  title,
  prevHref,
  nextHref,
  todayHref,
  labels,
  extra,
}: {
  title: string;
  prevHref: string;
  nextHref: string;
  /** Joriy oy körsatilmayotgan bölsa: "Bugun" tugmasi. */
  todayHref: string | null;
  labels: { today: string; prev: string; next: string };
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Heading level={2}>{title}</Heading>
      <div className="flex items-center gap-1">
        {extra}
        {todayHref && (
          <Button asChild variant="ghost" size="40">
            <Link href={todayHref}>{labels.today}</Link>
          </Button>
        )}
        <Link href={prevHref} aria-label={labels.prev} className={ARROW_CLASS}>
          <IconChevronLeft className="size-5" />
        </Link>
        <Link href={nextHref} aria-label={labels.next} className={ARROW_CLASS}>
          <IconChevronRight className="size-5" />
        </Link>
      </div>
    </div>
  );
}
