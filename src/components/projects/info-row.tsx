import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { TablerIcon } from "@/components/ui-biib/Button";
import { IconTile } from "@/components/ui-biib/Rows";
import { Line } from "@/components/ui-biib/Line";

/**
 * Bitta maʼlumot: belgi, nomi va ostida qiymati. Hamma qator bir xil balandlikda, matn bir qatorda.
 * `href` berilsa butun qator bosiladi (`newTab`: yangi oynada). `aside`: öng çetdagi tugma yoki izoh.
 * `still`: qiymat film nomi, u aylanmaydi. `ul` içida işlatiladi.
 */
export function InfoRow({ icon, label, value, href, newTab, aside, still }: { icon: TablerIcon; label: string; value: string; href?: string; newTab?: boolean; aside?: ReactNode; still?: boolean }) {
  const body = (
    <>
      <IconTile icon={icon} />
      <span className="min-w-0 flex-1">
        <Line className="t-small text-[var(--ink-3)]">{label}</Line>
        <Line still={still} className={href ? "link tabular-nums" : "font-medium text-[var(--ink)]"}>{value}</Line>
      </span>
    </>
  );
  const row = "flex min-h-[4.25rem] min-w-0 flex-1 items-center gap-3 py-2.5";
  return (
    <li className="flex items-center gap-2">
      {!href ? (
        <div className={row}>{body}</div>
      ) : newTab ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={row}>{body}</a>
      ) : href.startsWith("/") ? (
        <Link href={href} className={row}>{body}</Link>
      ) : (
        <a href={href} className={row}>{body}</a>
      )}
      {aside && <div className="shrink-0">{aside}</div>}
    </li>
  );
}
