import { useTranslations } from "next-intl";
import { IconCalendarCheck } from "@tabler/icons-react";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui-biib/Card";
import { Line } from "@/components/ui-biib/Line";
import { Rows, Row, RowText } from "@/components/ui-biib/Rows";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { fmtDmy, sharePercent, slipTone, type SlipTone } from "@/lib/projects/slippage";
import type { SlippageProjectRow } from "@/server/queries/slippage";

const SLIP_STATUS: Record<SlipTone, StatusTone> = { green: "success", amber: "warning", red: "danger", muted: "neutral" };

function Slip({ days }: { days: number | null }) {
  const t = useTranslations("staffX.deadlineSlippage");
  if (days == null) return <span className="text-[var(--ink-3)]">—</span>;
  return <Status tone={SLIP_STATUS[slipTone(days)]}>{t("delta", { sign: days > 0 ? "+" : days < 0 ? "−" : "", days: Math.abs(days) })}</Status>;
}

const share = (value: number | null) => {
  const pct = sharePercent(value);
  return pct == null ? "—" : `${pct}%`;
};

/** Loyihalar surilgan kunlari böyiça, eng köpi birinçi. Telefonda qatorlar, keng ekranda jadval. */
export function SlippageTable({ rows }: { rows: SlippageProjectRow[] }) {
  const t = useTranslations("staffX.deadlineSlippage");
  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState compact icon={IconCalendarCheck} title={t("empty")} />
      </Card>
    );
  }
  return (
    <>
      <Card className="xl:hidden">
        <Rows>
          {rows.map((r) => (
            <Row key={r.projectId} href={`/projects/${r.projectId}`}>
              <RowText
                title={r.projectName}
                sub={[`${fmtDmy(r.baselineEnd)} → ${fmtDmy(r.currentEnd)}`, r.studioName, `${t("reschedules")}: ${r.reschedules}`, r.typeName].filter(Boolean).join(", ")}
                aside={<Slip days={r.slipDays} />}
              />
            </Row>
          ))}
        </Rows>
      </Card>
      <Card bare className="overflow-hidden max-xl:hidden">
        <table className="data-table">
          <colgroup>
            <col className="w-[26%]" />
            <col className="w-[20%]" />
            <col />
            <col />
            <col />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr>
              <th>{t("project")}</th>
              <th>{t("studio")}</th>
              <th className="num">{t("baselineEnd")}</th>
              <th className="num">{t("currentEnd")}</th>
              <th className="num">{t("slipDays")}</th>
              <th className="num">{t("reschedules")}</th>
              <th className="num">{t("studioShare")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.projectId}>
                <td>
                  <Link href={`/projects/${r.projectId}`}>
                    <Line still className="font-semibold text-[var(--ink)]">{r.projectName}</Line>
                    <Line className="t-small text-[var(--ink-3)]">{r.typeName}</Line>
                  </Link>
                </td>
                <td><Line className="text-[var(--ink-2)]">{r.studioName ?? "—"}</Line></td>
                <td className="num text-[var(--ink-3)]">{fmtDmy(r.baselineEnd)}</td>
                <td className="num font-medium">{fmtDmy(r.currentEnd)}</td>
                <td className="num"><Slip days={r.slipDays} /></td>
                <td className="num">{r.reschedules}</td>
                <td className="num">{share(r.studioShare)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
