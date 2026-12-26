"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { IconAlertTriangle, IconBuildingStore, IconCalendarDue, IconCalendarQuestion, IconChartBar } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { InfoRow } from "@/components/projects/info-row";
import { Card } from "@/components/ui-biib/Card";
import { Line } from "@/components/ui-biib/Line";
import { Rows, Row, RowText } from "@/components/ui-biib/Rows";
import { Section } from "@/components/ui-biib/Section";
import { mergeActualAndForecast, orderCurrencies, type CashflowRow, type ForecastBuckets } from "@/lib/finance/forecast";
import { moneyText } from "@/lib/money-text";
import { cn } from "@/lib/utils";
import type { CashflowActual, CashflowStudioRow } from "@/server/queries/finance";
import { splitMonth } from "./format";

const COLOR = { paid: "bg-[var(--chart-done)]", forecast: "bg-[var(--chart-active)]" };
const KINDS = ["paid", "forecast"] as const;

/** Boşi va oxiridagi boş oylar çiqmaydi, oraliqdagisi qoladi: vaqt uzilmasin. */
function usedMonths(rows: CashflowRow[]): CashflowRow[] {
  const has = (r: CashflowRow) => r.paid > 0 || r.forecast > 0;
  const first = rows.findIndex(has);
  return first < 0 ? [] : rows.slice(first, rows.findLastIndex(has) + 1);
}

/**
 * Pul oqimi oylar böyiça: oldingi oylarda tölangani, keyingilarida bosqiç muddatlaridan çiqqan prognoz.
 * Valyutalar heç qaçon qöşilmaydi, bittasi tanlanadi.
 */
export function Cashflow({
  months,
  currentMonth,
  actual,
  buckets,
  byStudio,
}: {
  months: string[];
  currentMonth: string;
  actual: CashflowActual[];
  /** bucketForecast(forecastStages, joriy oydan boshlangan oylar) natijasi */
  buckets: ForecastBuckets;
  byStudio: CashflowStudioRow[];
}) {
  const t = useTranslations("staffX.paymentsRegister");
  const tr = useTranslations();
  const currencies = orderCurrencies([...actual.map((a) => a.currency), ...Object.keys(buckets), ...byStudio.map((s) => s.currency)]);
  const [picked, setPicked] = useState<string | null>(null);
  const currency = picked && currencies.includes(picked) ? picked : (currencies[0] ?? "UZS");

  const rows = usedMonths(mergeActualAndForecast(actual, buckets, months, currency));
  const max = Math.max(1, ...rows.flatMap((r) => [r.paid, r.forecast]));
  const total = (kind: (typeof KINDS)[number]) => rows.reduce((sum, r) => sum + r[kind], 0);
  const money = (n: number) => moneyText(tr, n, currency);
  const monthLabel = (m: string) => {
    const [y, mo] = splitMonth(m);
    return `${t(`monthsShort.m${mo}`)} ${y}`;
  };

  const b = buckets[currency] ?? {};
  const outside = [
    { key: "overdue", icon: IconAlertTriangle, label: t("overdueBucket"), value: b.overdue ?? 0 },
    { key: "nodate", icon: IconCalendarQuestion, label: t("noDate"), value: b.nodate ?? 0 },
    { key: "later", icon: IconCalendarDue, label: t("later"), value: b.later ?? 0 },
  ].filter((s) => s.value > 0);
  const studios = byStudio.filter((s) => s.currency === currency);

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <Section
        title={t("forecast")}
        action={
          currencies.length > 1 && (
            <div role="group" aria-label={t("currency")} className="segmented">
              {currencies.map((c) => (
                <button key={c} type="button" onClick={() => setPicked(c)} aria-pressed={c === currency} className="segment">
                  {c}
                </button>
              ))}
            </div>
          )
        }
      >
        <Card className="flex flex-col gap-6">
          {rows.length === 0 ? (
            <EmptyState compact icon={IconChartBar} title={t("forecastEmpty")} description={t("forecastHint")} />
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-5">
                {KINDS.map((kind) => (
                  <div key={kind} className="min-w-0">
                    <dt className="flex items-center gap-2 text-[var(--ink-3)]">
                      <span aria-hidden className={cn("size-3 shrink-0 rounded-[3px]", COLOR[kind])} />
                      <Line>{t(kind)}</Line>
                    </dt>
                    <Line as="dd" className="t-h2 tabular-nums">{money(total(kind))}</Line>
                  </div>
                ))}
              </dl>
              <ul className="flex flex-col gap-3">
                {rows.map((r) => (
                  <li key={r.month} className="grid min-h-6 grid-cols-[5.25rem_minmax(0,1fr)] items-center gap-3">
                    <span className={cn("whitespace-nowrap tabular-nums", r.month === currentMonth ? "font-semibold text-[var(--ink)]" : "text-[var(--ink-2)]")}>{monthLabel(r.month)}</span>
                    <span className="flex min-w-0 flex-col gap-1">
                      {KINDS.filter((kind) => r[kind] > 0).map((kind) => (
                        <span key={kind} className="flex min-w-0 items-center gap-3">
                          <span aria-hidden className="h-3 min-w-0 flex-1">
                            <span className={cn("bar-fill block h-full min-w-1.5 rounded-r-[4px]", COLOR[kind])} style={{ width: `${(r[kind] / max) * 100}%` }} />
                          </span>
                          <span className="sr-only">{t(kind)}</span>
                          <span className="shrink-0 whitespace-nowrap text-right tabular-nums text-[var(--ink)]">{money(r[kind])}</span>
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="t-small text-[var(--ink-3)]">{t("forecastHint")}</p>
            </>
          )}
          {outside.length > 0 && (
            <ul className="split-list">
              {outside.map((s) => (
                <InfoRow key={s.key} icon={s.icon} label={s.label} value={money(s.value)} />
              ))}
            </ul>
          )}
        </Card>
      </Section>

      {studios.length > 0 && (
        <Section title={t("byStudio")}>
          <Card>
            <Rows>
              {studios.map((s, i) => (
                <Row key={`${s.studioName ?? "-"}-${i}`}>
                  <RowText
                    title={s.studioName ?? tr("projects.contractor.none")}
                    sub={`${t("remaining")}: ${money(s.remaining)}`}
                    aside={<span className="font-semibold text-[var(--ink)]">{money(s.paid12m)}</span>}
                  />
                </Row>
              ))}
            </Rows>
          </Card>
        </Section>
      )}
    </div>
  );
}
