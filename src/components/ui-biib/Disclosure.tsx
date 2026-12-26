import type { ReactNode } from "react";
import { IconChevronDown } from "@tabler/icons-react";
import type { TablerIcon } from "./Button";

/** Kam kerak bölimlar: nomi körinib turadi, bosilsa oçiladi. JS siz işlaydi. */
export function Disclosure({ title, icon: Icon, count, open = false, children }: { title: ReactNode; icon?: TablerIcon; count?: number; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="disclosure group rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)]">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2 font-medium text-[var(--ink)] sm:px-5 [&::-webkit-details-marker]:hidden">
        {Icon && <Icon className="size-[22px] shrink-0 text-[var(--accent-text)]" stroke={1.75} />}
        <span className="min-w-0 flex-1">{title}</span>
        {count != null && count > 0 && <span className="tabular-nums text-[var(--ink-3)]">{count}</span>}
        <IconChevronDown aria-hidden className="size-5 shrink-0 text-[var(--ink-3)] transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-[var(--line)] p-4 sm:p-5">{children}</div>
    </details>
  );
}
