import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { IconCash, IconMovie } from "@tabler/icons-react";
import { requireUser } from "@/lib/session";
import { isOwner } from "@/lib/permissions/owner";
import { canSeeMoney } from "@/lib/permissions/money";
import { canViewWeeklyBrief, formatInt, tashkentToday } from "@/lib/reports/weekly-brief-core";
import { MONEY_MASK } from "@/lib/permissions/project-editors";
import { moneyText } from "@/lib/money-text";
import { EmptyState } from "@/components/empty-state";
import { MoneyBar } from "@/components/projects/money-bar";
import { Rows, Row, RowText } from "@/components/ui-biib/Rows";
import { Stats } from "@/components/ui-biib/Stats";
import { ReportHeader } from "@/components/staff/weekly-brief/report-header";
import { Section } from "@/components/ui-biib/Section";
import { Card } from "@/components/ui-biib/Card";
import { Segmented } from "@/components/ui-biib/Segmented";
import {
  getMinistryReport,
  ministryPeriodToParams,
  parseMinistryPeriod,
} from "@/server/queries/ministry-report";
import { Line } from "@/components/ui-biib/Line";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** "YYYY-MM-DD" → "dd.mm.yyyy". */
function dmy(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

/**
 * Ministrlik uchun davriy hisobot — markaz davr ichida nima ishlab chiqarganining bosma
 * uchun qulay jamlanmasi: sarlavha plitkalar, tur boʻyicha ishlab chiqarish va byudjet
 * jadvallari. Kirish: 4 ta rahbar lavozimi + egasi (reports/layout.tsx ham tekshiradi).
 * Pul summalari faqat money-ruxsatli foydalanuvchiga koʻrinadi (aks holda ***).
 */
export default async function MinistryReportPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const owner = isOwner(me.email);
  if (!canViewWeeklyBrief(me.position, owner)) redirect("/dashboard");

  const [t, tr, locale, sp, canMoney] = await Promise.all([
    getTranslations("staffX.ministryReport"),
    getTranslations(),
    getLocale(),
    searchParams,
    canSeeMoney({ id: me.id, email: me.email }),
  ]);

  const period = parseMinistryPeriod((k) => {
    const v = sp[k];
    return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
  });
  const report = await getMinistryReport(period.from, period.to, locale);

  const qs = ministryPeriodToParams(period).toString();
  const exportHref = `/api/export/ministry${qs ? `?${qs}` : ""}`;

  const currentYear = Number(tashkentToday().slice(0, 4));
  const years = [...new Set([currentYear, currentYear - 1, period.year ?? currentYear])];
  const periodOptions = years.map((year) => ({
    href: `/reports/ministry?year=${year}`,
    label: t("yearLabel", { year: String(year) }),
    active: period.year === year,
  }));
  const money = (n: number, currency = "UZS") => (canMoney ? moneyText(tr, n, currency) : MONEY_MASK);
  const primaryBudget = report.budget.find((b) => b.currency === "UZS") ?? report.budget[0] ?? null;
  const onTime = report.discipline.onTimePercent;

  return (
    <div>
      <ReportHeader exportHref={exportHref} exportLabel={t("export")}>
        <Segmented items={periodOptions} label={t("period")} />
        {period.year == null && <Line className="mt-2 tabular-nums text-[var(--ink-2)]">{`${t("period")}: ${dmy(period.from)} - ${dmy(period.to)}`}</Line>}
      </ReportHeader>

      <div className="flex min-w-0 flex-col gap-8 lg:gap-12">
        <Stats
          items={[
            { label: t("producedTotal"), value: formatInt(report.produced.total) },
            { label: t("inProduction"), value: formatInt(report.inProduction) },
            { label: t("onTimePercent"), value: onTime == null ? null : `${onTime}%`, tone: onTime == null ? undefined : onTime >= 85 ? "success" : onTime >= 60 ? "warning" : "danger" },
            { label: t("budgetPaid"), value: money(primaryBudget?.paid ?? 0, primaryBudget?.currency) },
          ]}
        />

        <Section title={t("producedTitle")}>
          <Card>
            {report.produced.byType.length === 0 ? (
              <EmptyState compact icon={IconMovie} title={t("empty")} />
            ) : (
              <Rows>
                {report.produced.byType.map((row) => (
                  <Row key={row.name}><RowText title={row.name} aside={<span className="font-semibold text-[var(--ink)]">{formatInt(row.count)}</span>} /></Row>
                ))}
                <Row><RowText strong title={t("totalRow")} aside={<span className="font-semibold text-[var(--ink)]">{formatInt(report.produced.total)}</span>} /></Row>
              </Rows>
            )}
          </Card>
        </Section>

        <Section title={t("budgetTitle")}>
          {report.budget.length === 0 ? (
            <Card>
              <EmptyState compact icon={IconCash} title={t("budgetEmpty")} />
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {report.budget.map((row) => (
                <Card key={row.currency}>
                  <Line className="t-small text-[var(--ink-3)]">{t("plannedHeader")}</Line>
                  <Line className="t-h1 mb-4 tabular-nums">{money(row.planned, row.currency)}</Line>
                  <MoneyBar
                    share={canMoney && row.planned > 0 ? (row.paid / row.planned) * 100 : 0}
                    left={{ label: t("paidHeader"), value: money(row.paid, row.currency) }}
                    right={{ label: t("remainingHeader"), value: money(row.remaining, row.currency) }}
                  />
                </Card>
              ))}
            </div>
          )}
        </Section>

        <Section title={t("disciplineTitle")}>
          <Stats
            items={[
              { label: t("disciplineCompleted"), value: formatInt(report.discipline.completedStages) },
              { label: t("disciplineLate"), value: formatInt(report.discipline.late), tone: report.discipline.late > 0 ? "danger" : undefined },
              { label: t("studiosEngagedLabel"), value: formatInt(report.studiosEngaged) },
            ]}
          />
        </Section>
      </div>
    </div>
  );
}
