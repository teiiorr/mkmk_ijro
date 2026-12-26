import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { IconCircleCheck } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui-biib/Card";
import { Rows, Row, RowText } from "@/components/ui-biib/Rows";
import { Section } from "@/components/ui-biib/Section";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { moneyText } from "@/lib/money-text";
import type { BudgetMismatchRow, MissingAmountsRow, OverpaidRow } from "@/server/queries/finance";

function Group({ title, count, tone, children }: { title: string; count: number; tone: StatusTone; children: ReactNode }) {
  const t = useTranslations("staffX.paymentsRegister");
  return (
    <Section title={title} meta={count > 0 ? <Status tone={tone}>{count}</Status> : undefined}>
      <Card>{count > 0 ? <Rows>{children}</Rows> : <EmptyState compact icon={IconCircleCheck} title={t("noAnomalies")} />}</Card>
    </Section>
  );
}

/** Uç xil moliyaviy xato: rejadan ortiq tölov, byudjetga teng kelmagan bosqiçlar, summasiz bosqiçlar. */
export function AnomaliesPanel({
  overpaid,
  budgetMismatch,
  missingAmounts,
}: {
  overpaid: OverpaidRow[];
  budgetMismatch: BudgetMismatchRow[];
  missingAmounts: MissingAmountsRow[];
}) {
  const t = useTranslations("staffX.paymentsRegister");
  const tr = useTranslations();
  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-3">
      <Group title={t("overpaid")} count={overpaid.length} tone="danger">
        {overpaid.map((r) => (
          <Row key={r.stageId} href={`/projects/${r.projectId}/stages/${r.stageId}`}>
            <RowText
              title={r.projectName}
              sub={`${r.stageName}, ${t("planned")}: ${moneyText(tr, r.planned, r.currency)}, ${t("paid")}: ${moneyText(tr, r.paid, r.currency)}`}
              aside={<span className="font-semibold text-[var(--danger)]">+{moneyText(tr, r.over, r.currency)}</span>}
            />
          </Row>
        ))}
      </Group>
      <Group title={t("budgetMismatch")} count={budgetMismatch.length} tone="warning">
        {budgetMismatch.map((r) => {
          const diff = r.stagesTotal - r.budget;
          return (
            <Row key={r.projectId} href={`/projects/${r.projectId}`}>
              <RowText
                title={r.projectName}
                sub={`${t("budget")}: ${moneyText(tr, r.budget, r.currency)}, ${t("stagesTotal")}: ${moneyText(tr, r.stagesTotal, r.currency)}`}
                aside={<span className={diff > 0 ? "font-semibold text-[var(--danger)]" : "font-semibold text-[var(--warning)]"}>{`${diff > 0 ? "+" : "−"}${moneyText(tr, Math.abs(diff), r.currency)}`}</span>}
              />
            </Row>
          );
        })}
      </Group>
      <Group title={t("missingAmounts")} count={missingAmounts.length} tone="warning">
        {missingAmounts.map((r) => (
          <Row key={r.projectId} href={`/projects/${r.projectId}`}>
            <RowText title={r.projectName} sub={t("missingOf", { missing: r.missingCount, total: r.totalStages })} />
          </Row>
        ))}
      </Group>
    </div>
  );
}
