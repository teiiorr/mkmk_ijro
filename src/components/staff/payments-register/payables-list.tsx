import { useTranslations } from "next-intl";
import { IconCircleCheck } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui-biib/Card";
import { Line } from "@/components/ui-biib/Line";
import { Rows, Row } from "@/components/ui-biib/Rows";
import { Section } from "@/components/ui-biib/Section";
import { moneyText } from "@/lib/money-text";
import type { PayableRow } from "@/server/queries/finance";

/** Qabul qilinganidan keyin shuncha kundan oshsa — qizil (kechikkan toʻlov). */
export const PAYABLE_AGING_DAYS = 30;

function remainingByCurrency(rows: PayableRow[]): { currency: string; amount: number }[] {
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.currency, (map.get(r.currency) ?? 0) + r.remaining);
  return [...map.entries()]
    .map(([currency, amount]) => ({ currency, amount }))
    .sort((a, b) => (a.currency === "UZS" ? -1 : b.currency === "UZS" ? 1 : a.currency.localeCompare(b.currency)));
}

function PayableItem({ row, kind }: { row: PayableRow; kind: "accepted" | "upcoming" }) {
  const t = useTranslations("staffX.paymentsRegister");
  const tr = useTranslations();
  const days = kind === "accepted" ? row.daysSinceCompleted : row.daysSinceSubmitted;
  const aged = kind === "accepted" && days != null && days > PAYABLE_AGING_DAYS;
  const age =
    days == null
      ? null
      : kind === "accepted"
        ? days === 0 ? t("acceptedToday") : t("acceptedAgo", { days })
        : days === 0 ? t("submittedToday") : t("submittedAgo", { days });
  return (
    <Row href={`/projects/${row.projectId}/stages/${row.stageId}`}>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-3">
          <Line still className="font-semibold text-[var(--ink)]">{row.projectName}</Line>
          <span className="shrink-0 font-semibold tabular-nums text-[var(--ink)]">{moneyText(tr, row.remaining, row.currency)}</span>
        </span>
        <Line className="text-[var(--ink-3)]">{[row.stageName, row.studioName, `${t("planned")}: ${moneyText(tr, row.planned, row.currency)}`, `${t("paid")}: ${moneyText(tr, row.paid, row.currency)}`].filter(Boolean).join(", ")}</Line>
        {age && <Line className={aged ? "font-medium text-[var(--danger)]" : "text-[var(--ink-3)]"}>{age}</Line>}
      </span>
    </Row>
  );
}

function PayablesSection({ title, hint, rows, kind }: { title: string; hint: string; rows: PayableRow[]; kind: "accepted" | "upcoming" }) {
  const t = useTranslations("staffX.paymentsRegister");
  const tr = useTranslations();
  const total = remainingByCurrency(rows).map((x) => moneyText(tr, x.amount, x.currency)).join(", ");
  return (
    <Section title={title} action={total ? <span className="font-semibold tabular-nums text-[var(--ink)]">{total}</span> : undefined}>
      <Card>
        {rows.length === 0 ? (
          <EmptyState compact icon={IconCircleCheck} title={t(kind === "accepted" ? "acceptedNone" : "upcomingNone")} />
        ) : (
          <>
            <Line className="mb-3 text-[var(--ink-3)]">{hint}</Line>
            <Rows>
              {rows.map((r) => (
                <PayableItem key={r.stageId} row={r} kind={kind} />
              ))}
            </Rows>
          </>
        )}
      </Card>
    </Section>
  );
}

/** Tölaniş kerak bölgan bosqiçlar: qabul qilinganlari va qabul qilinişini kutayotganlari. */
export function PayablesList({ accepted, upcoming }: { accepted: PayableRow[]; upcoming: PayableRow[] }) {
  const t = useTranslations("staffX.paymentsRegister");
  return (
    <div className="flex flex-col gap-8 lg:gap-12">
      <PayablesSection title={t("acceptedUnpaid")} hint={t("acceptedHint", { days: PAYABLE_AGING_DAYS })} rows={accepted} kind="accepted" />
      <PayablesSection title={t("upcoming")} hint={t("upcomingHint")} rows={upcoming} kind="upcoming" />
    </div>
  );
}
