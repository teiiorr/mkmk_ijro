import * as React from "react";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import type { TablerIcon } from "./Button";
import { Line } from "./Line";

/** Karta içidagi röyxat: qatorlar çiziq bilan ajraladi, hammasi bir xil balandlikda. */
export function Rows({ className, children }: { className?: string; children: React.ReactNode }) {
  return <ul className={cn("-my-2 divide-y divide-[var(--line)]", className)}>{children}</ul>;
}

export function Row({
  href,
  onClick,
  className,
  children,
}: {
  href?: string;
  onClick?: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  const cls = cn("-mx-5 flex min-h-[4.25rem] min-w-0 items-center gap-3 px-5 py-2.5 sm:-mx-6 sm:px-6", className);
  const active = "transition-colors [@media(hover:hover)]:hover:bg-[var(--glass)] active:bg-[var(--glass)]";
  if (href) {
    return (
      <li>
        <Link href={href} onClick={onClick} className={cn(cls, active)}>
          {children}
        </Link>
      </li>
    );
  }
  if (onClick) {
    return (
      <li>
        <button type="button" onClick={onClick} className={cn(cls, active, "w-[calc(100%+2.5rem)] text-left sm:w-[calc(100%+3rem)]")}>
          {children}
        </button>
      </li>
    );
  }
  return (
    <li>
      <div className={cls}>{children}</div>
    </li>
  );
}

/** Qator boşidagi belgi: hamma röyxatlarda bir xil ölçam va rang. */
export function IconTile({ icon: Icon, className }: { icon: TablerIcon; className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-[var(--surface-2)] text-[var(--accent-text)]", className)}>
      <Icon size={22} stroke={1.75} />
    </span>
  );
}

type Text = string | number | null | undefined | false;

/**
 * Qator matni, hammasi bir qatorli: nomi jim turadi, ostidagi izohi siğmasa aylanadi. `aside`: öngda son
 * yoki sana. `status`: holat, ikkinçi qatorning öng çetida, nomga joy qolsin.
 */
export function RowText({ title, sub, aside, status, strong }: { title: Text; sub?: Text; aside?: React.ReactNode; status?: React.ReactNode; strong?: boolean }) {
  const hasSub = sub !== null && sub !== undefined && sub !== false && sub !== "";
  return (
    <>
      <span className="min-w-0 flex-1">
        <Line still className={cn("text-[var(--ink)]", strong ? "font-semibold" : "font-medium")}>{title}</Line>
        {(hasSub || status) && (
          <span className="mt-0.5 flex items-center gap-3">
            {hasSub && <Line className="t-small flex-1 text-[var(--ink-3)]">{sub}</Line>}
            {status && <span className="ml-auto flex shrink-0">{status}</span>}
          </span>
        )}
      </span>
      {aside && <span className="shrink-0 text-right tabular-nums text-[var(--ink-2)]">{aside}</span>}
    </>
  );
}
