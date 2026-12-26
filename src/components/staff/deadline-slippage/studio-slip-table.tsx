import { useTranslations } from "next-intl";
import { IconBuildingStore } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui-biib/Card";
import { Line } from "@/components/ui-biib/Line";
import { Rows, Row, RowText } from "@/components/ui-biib/Rows";
import { cn } from "@/lib/utils";
import type { SlippageStudioRow } from "@/server/queries/slippage";

function Average({ value }: { value: number | null }) {
  const t = useTranslations("staffX.deadlineSlippage");
  if (value == null) return <span className="text-[var(--ink-3)]">—</span>;
  return (
    <span className={cn("font-semibold tabular-nums", value > 0 ? "text-[var(--danger)]" : value < 0 ? "text-[var(--success)]" : "text-[var(--ink)]")}>
      {t("delta", { sign: value > 0 ? "+" : value < 0 ? "−" : "", days: Math.abs(value) })}
    </span>
  );
}

/** Studiyalar böyiça: bosqiçga örtaça surilişi, köçirişlar va uzaytiriş sörovlari. */
export function StudioSlipTable({ rows }: { rows: SlippageStudioRow[] }) {
  const t = useTranslations("staffX.deadlineSlippage");
  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState compact icon={IconBuildingStore} title={t("studiosEmpty")} />
      </Card>
    );
  }
  return (
    <>
      <Card className="sm:hidden">
        <Rows>
          {rows.map((r) => (
            <Row key={r.studioId}>
              <RowText
                title={r.studioName || "—"}
                sub={[`${t("reschedules")}: ${r.reschedules}`, `${t("extApproved")}: ${r.extApproved}`, `${t("extRejected")}: ${r.extRejected}`].join(", ")}
                aside={<Average value={r.avgSlipPerStage} />}
              />
            </Row>
          ))}
        </Rows>
      </Card>
      <Card bare className="overflow-hidden max-sm:hidden">
        <table className="data-table">
          <colgroup>
            <col className="w-[36%]" />
            <col />
            <col />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th>{t("studio")}</th>
              <th className="num"><Line>{t("avgSlip")}</Line></th>
              <th className="num"><Line>{t("reschedules")}</Line></th>
              <th className="num"><Line>{t("extApproved")}</Line></th>
              <th className="num"><Line>{t("extRejected")}</Line></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.studioId}>
                <td><Line className="font-semibold text-[var(--ink)]">{r.studioName || "—"}</Line></td>
                <td className="num"><Average value={r.avgSlipPerStage} /></td>
                <td className="num">{r.reschedules}</td>
                <td className="num">{r.extApproved}</td>
                <td className="num">{r.extRejected}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
