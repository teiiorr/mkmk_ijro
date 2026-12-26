import { IconInbox, type Icon as TablerIcon } from "@tabler/icons-react";
import { cn } from "@/lib/utils";

/** Hali maʼlumot yöq joy: belgi, nima ekani va keyingi qadam. `compact`: karta içidagi kiçik körinişi. */
export function EmptyState({
  icon: Icon = IconInbox,
  title,
  description,
  action,
  compact,
}: {
  icon?: TablerIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-2 text-center", compact ? "py-4" : "px-4 py-14")}>
      <Icon aria-hidden className={cn("text-[var(--accent-text)]", compact ? "size-8" : "size-12")} stroke={1.5} />
      <p className={compact ? "text-[var(--ink-2)]" : "t-h3 text-[var(--ink)]"}>{title}</p>
      {description && <p className="max-w-md text-[var(--ink-2)]">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
