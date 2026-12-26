import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/session";
import { isOwner } from "@/lib/permissions/owner";
import { formatDate } from "@/lib/dates";
import { localizeName } from "@/lib/names";
import { ReportHeader } from "@/components/staff/weekly-brief/report-header";
import { Section } from "@/components/ui-biib/Section";
import { Stats } from "@/components/ui-biib/Stats";
import {
  canViewSlippage,
  parseSlippageFilters,
  round1,
  sharePercent,
  slippageFiltersToParams,
} from "@/lib/projects/slippage";
import { getSlippageFilterOptions, getSlippageReport } from "@/server/queries/slippage";
import { SlippageFilters } from "@/components/staff/deadline-slippage/slippage-filters";
import { SlippageTable } from "@/components/staff/deadline-slippage/slippage-table";
import { StudioSlipTable } from "@/components/staff/deadline-slippage/studio-slip-table";
import { StageDurationBenchmark } from "@/components/staff/deadline-slippage/stage-duration-benchmark";

type SP = Promise<Record<string, string | string[] | undefined>>;

/**
 * Muddat surilishi tahlili: loyihalar reytingi, studiyalar kesimi va rejalashtirish aniqligi.
 * BIIB: sarlavha + bitta sarhisob qator (plitka EMAS), filtrlar header asboblarida,
 * jadvallar qattiq kartada. Kirish: 4 ta rahbar lavozimi + egasi (layout ham tekshiradi).
 */
export default async function SlippageReportPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  if (!canViewSlippage(me.position, isOwner(me.email))) redirect("/dashboard");

  const [t, locale, sp] = await Promise.all([getTranslations("staffX.deadlineSlippage"), getLocale(), searchParams]);
  const filters = parseSlippageFilters((k) => {
    const v = sp[k];
    return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
  });

  const [report, options] = await Promise.all([getSlippageReport(filters, locale), getSlippageFilterOptions(locale)]);

  const qs = slippageFiltersToParams(filters).toString();
  const exportHref = `/api/export/slippage${qs ? `?${qs}` : ""}`;

  // Sarhisob: faqat oʻzgarishlari qayd etilgan loyihalar boʻyicha.
  const rows = report.projects;
  const slipped = rows.filter((r) => (r.slipDays ?? 0) > 0).length;
  const totalReschedules = rows.reduce((a, r) => a + r.reschedules, 0);
  const studioReschedules = rows.reduce((a, r) => a + r.studioReschedules, 0);
  const withSlip = rows.filter((r) => r.slipDays != null);
  const avgSlip = withSlip.length ? round1(withSlip.reduce((a, r) => a + (r.slipDays ?? 0), 0) / withSlip.length) : null;
  const overallShare = sharePercent(totalReschedules > 0 ? studioReschedules / totalReschedules : null);

  const avgDisplay = avgSlip == null ? null : avgSlip > 0 ? `+${avgSlip}` : avgSlip < 0 ? `−${Math.abs(avgSlip)}` : "0";

  return (
    <div>
      <ReportHeader exportHref={exportHref} exportLabel={t("export")}>
        <SlippageFilters
          types={options.types}
          studios={options.studios}
          curators={options.curators.map((c) => ({ id: c.id, name: localizeName(c.name, locale) }))}
        />
      </ReportHeader>

      <div className="flex min-w-0 flex-col gap-8 lg:gap-12">
        <Stats
          items={[
            { label: t("kpiSlipped"), value: String(slipped), tone: slipped > 0 ? "danger" : undefined },
            { label: t("kpiAvgSlip"), value: avgDisplay, tone: avgSlip == null || avgSlip <= 0 ? undefined : avgSlip > 14 ? "danger" : "warning" },
            { label: t("kpiReschedules"), value: String(totalReschedules) },
            { label: t("studioShare"), value: overallShare == null ? null : `${overallShare}%` },
          ]}
        />

        <Section title={t("projectsTitle")}>
          <SlippageTable rows={rows} />
          {report.trackingSince && <p className="mt-3 text-[var(--ink-3)]">{t("trackingSince", { date: formatDate(report.trackingSince, locale) })}</p>}
        </Section>

        <Section title={t("studiosTitle")}>
          <StudioSlipTable rows={report.studios} />
        </Section>

        <Section title={t("benchmarkTitle")}>
          <StageDurationBenchmark rows={report.benchmarks} />
        </Section>
      </div>
    </div>
  );
}
