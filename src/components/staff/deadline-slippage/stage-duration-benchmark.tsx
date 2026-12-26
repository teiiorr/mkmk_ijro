import { useTranslations } from "next-intl";
import { IconListCheck } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui-biib/Card";
import { Line } from "@/components/ui-biib/Line";
import { isUnrealisticNorm, type BenchmarkRow } from "@/lib/projects/slippage";

const pct = (v: number, max: number) => `${Math.min(100, Math.max(0, (v / max) * 100))}%`;

/** Reja va amaldagi kunlar bitta çiziqda: töldirilgani amalda, tik çiziq rejada. */
function DurationBar({ row, max }: { row: BenchmarkRow; max: number }) {
  return (
    <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]" aria-hidden>
      {row.p80 != null && <span className="absolute inset-y-0 left-0 rounded-full bg-[color-mix(in_srgb,var(--chart-active)_36%,transparent)]" style={{ width: pct(row.p80, max) }} />}
      {row.median != null && <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--chart-active)]" style={{ width: pct(row.median, max) }} />}
      {row.defaultDays != null && row.defaultDays > 0 && <span className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-[var(--ink)]" style={{ left: pct(row.defaultDays, max) }} />}
    </div>
  );
}

/**
 * Bosqiçlar böyiça: şablonda neça kun yozilgan va amalda neça kun ketgan. Reja amaldagidan ançagina
 * kam bölsa, qator qizil bilan ogohlantiradi.
 */
export function StageDurationBenchmark({ rows }: { rows: BenchmarkRow[] }) {
  const t = useTranslations("staffX.deadlineSlippage");
  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState compact icon={IconListCheck} title={t("benchmarkEmpty")} />
      </Card>
    );
  }
  const max = Math.max(1, ...rows.map((r) => Math.max(r.p80 ?? 0, r.median ?? 0, r.defaultDays ?? 0)));
  return (
    <Card>
      <Line className="mb-4 text-[var(--ink-3)]">{t("benchmarkHint")}</Line>
      <ul className="split-list">
        {rows.map((r) => {
          const bad = isUnrealisticNorm(r.median, r.defaultDays);
          return (
            <li key={r.templateItemId} className="flex flex-col gap-2 py-3.5">
              <div>
                <Line className="font-semibold text-[var(--ink)]">{r.stageName}</Line>
                <Line className="t-small text-[var(--ink-3)]">{r.typeName}</Line>
              </div>
              <DurationBar row={r} max={max} />
              <Line className={bad ? "text-[var(--danger)]" : "text-[var(--ink-2)]"}>
                {[`${t("norm")}: ${r.defaultDays ?? "—"}`, `${t("median")}: ${r.median ?? "—"}`, `${t("p80")}: ${r.p80 ?? "—"}`, `${t("sample")}: ${r.n}`, bad && t("unrealisticNorm")].filter(Boolean).join(", ")}
              </Line>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
