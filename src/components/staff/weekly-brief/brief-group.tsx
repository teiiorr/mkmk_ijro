import * as React from "react";
import { Rows, RowText } from "@/components/ui-biib/Rows";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { Line } from "@/components/ui-biib/Line";

/** Guruh signal rangi: faqat qaror talab qiladigan guruhlar (xavf/ogohlantirish) Status oladi. */
export type GroupTone = "default" | "success" | "warning" | "danger";

const COUNT_STATUS: Partial<Record<GroupTone, StatusTone>> = {
  warning: "warning",
  danger: "danger",
};

/**
 * Brifing guruhi — ramkali quti EMAS: yengil sarlavha + son, soʻng ajratuvchi qatorlar
 * (Rows). Birinchi `visible` ta qator koʻrinadi, qolgani JS'siz `<details>` ichida.
 * `render` har bir element uchun toʻliq `<Row>` qaytaradi (butun qator — havola).
 */
export function BriefGroup<T>({
  title,
  icon,
  tone = "default",
  items,
  render,
  getKey,
  moreLabel,
  visible = 6,
}: {
  title: string;
  icon?: React.ReactNode;
  tone?: GroupTone;
  items: T[];
  render: (item: T) => React.ReactNode;
  getKey: (item: T, i: number) => string;
  moreLabel: (count: number) => string;
  visible?: number;
}) {
  const head = items.slice(0, visible);
  const rest = items.slice(visible);
  const countTone = COUNT_STATUS[tone];

  return (
    <div className="min-w-0">
      <div className="flex min-h-12 items-center justify-between gap-3">
        <h3 className="flex min-w-0 items-center gap-2 t-h4">
          {icon && <span className="shrink-0 text-[var(--accent-text)]">{icon}</span>}
          <Line>{title}</Line>
        </h3>
        {countTone ? (
          <Status tone={countTone} className="shrink-0">
            {items.length}
          </Status>
        ) : (
          <span className="shrink-0 tabular-nums text-[var(--ink-3)]">{items.length}</span>
        )}
      </div>

      <Rows>{head.map((it, i) => <React.Fragment key={getKey(it, i)}>{render(it)}</React.Fragment>)}</Rows>

      {rest.length > 0 && (
        <details className="group">
          <summary className="link flex min-h-12 cursor-pointer list-none items-center justify-end group-open:hidden">
            {moreLabel(rest.length)}
          </summary>
          <Rows>{rest.map((it, i) => <React.Fragment key={getKey(it, i + visible)}>{render(it)}</React.Fragment>)}</Rows>
        </details>
      )}
    </div>
  );
}

/** Qator matni: nomi, ostida izohi, öngda son yoki sana. */
export function BriefRow({ primary, secondary, meta }: { primary: string; secondary?: string; meta?: React.ReactNode }) {
  return <RowText title={primary} sub={secondary} aside={meta} />;
}
