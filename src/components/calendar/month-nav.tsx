"use client";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui-biib/Button";

type Step = { label: string } & ({ href: string } | { onClick: () => void });

function Arrow({ step, icon }: { step: Step; icon: typeof IconChevronLeft }) {
  if ("href" in step) {
    return (
      <Button asChild variant="glass" icon={icon} className="nav-arrow">
        <Link href={step.href} aria-label={step.label} />
      </Button>
    );
  }
  return <Button variant="glass" icon={icon} iconOnly aria-label={step.label} onClick={step.onClick} />;
}

/** Oy almaştirgiç: öqlar ikki çetda, oy nomi örtada. Haftalik hisobotdagi bilan bir xil. */
export function MonthNav({ title, prev, next }: { title: string; prev: Step; next: Step }) {
  return (
    <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start">
      <Arrow step={prev} icon={IconChevronLeft} />
      <h2 className="t-h2 text-center tabular-nums sm:min-w-[12rem]">{title}</h2>
      <Arrow step={next} icon={IconChevronRight} />
    </div>
  );
}
