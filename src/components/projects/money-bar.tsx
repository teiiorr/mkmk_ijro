import { Line } from "@/components/ui-biib/Line";

type Side = { label: string; value: string };

/** Pul çiziği: töldirilgan qismi, ostida çapda ötkazilgan, öngda qolgan summa. */
export function MoneyBar({ share, left, right }: { share: number; left: Side; right: Side }) {
  return (
    <>
      <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-2)]" aria-hidden>
        {share > 0 && <div className="bar-fill h-full rounded-full bg-[var(--success)]" style={{ width: `max(${Math.min(100, share)}%, 0.625rem)` }} />}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <Line as="dt" className="t-small text-[var(--ink-3)]">{left.label}</Line>
          <Line as="dd" className="font-semibold tabular-nums text-[var(--ink)]">{left.value}</Line>
        </div>
        <div className="flex min-w-0 flex-col items-end">
          <Line as="dt" className="t-small text-[var(--ink-3)]">{right.label}</Line>
          <Line as="dd" className="font-semibold tabular-nums text-[var(--ink)]">{right.value}</Line>
        </div>
      </dl>
    </>
  );
}
