import { useTranslations } from "next-intl";
import { Stats } from "@/components/ui-biib/Stats";
import { moneyText } from "@/lib/money-text";
import { MONEY_MASK } from "@/lib/permissions/project-editors";
import { formatInt, KPI_TILES, metricDelta, type KpiKey, type WeeklyMetrics } from "@/lib/reports/weekly-brief-core";

/** Hafta raqamlari va ötgan haftaga nisbatan farqi. Farq bölmasa yoki solişturiş uçun hafta yöq bölsa, izoh çiqmaydi. */
export function KpiDeltaStrip({ metrics, prev, canMoney }: { metrics: WeeklyMetrics; prev: WeeklyMetrics | null; canMoney: boolean }) {
  const t = useTranslations("staffX.weeklyBrief");
  const tr = useTranslations();
  const fmt = (key: KpiKey, n: number) => (key === "paidUzs" ? moneyText(tr, n) : formatInt(n));

  return (
    <Stats
      items={KPI_TILES.map((tile) => {
        const masked = tile.money && !canMoney;
        const delta = masked ? null : metricDelta(metrics[tile.key], prev ? prev[tile.key] : null, tile.good);
        const moved = delta && delta.direction !== "flat";
        return {
          label: t(`kpi.${tile.key}`),
          value: masked ? MONEY_MASK : fmt(tile.key, metrics[tile.key]),
          note: moved ? `${delta.direction === "up" ? "+" : "−"}${fmt(tile.key, Math.abs(delta.diff))} ${t("vsPrev")}` : undefined,
          noteTone: moved ? (delta.tone === "good" ? "success" : delta.tone === "bad" ? "danger" : undefined) : undefined,
        };
      })}
    />
  );
}
