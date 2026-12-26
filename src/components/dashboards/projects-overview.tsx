import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Card } from "@/components/ui-biib/Card";
import { Section } from "@/components/ui-biib/Section";
import { getProjectStatusBreakdown, getProjectTypeBreakdown } from "@/server/queries/dashboards";
import { PROJECT_STATUS_CHART } from "@/lib/projects/status-tone";
import { Line } from "@/components/ui-biib/Line";

/**
 * Loyihalar umumiy manzarasi: holat va tur boʻyicha soni. Diagrammalar oddiy HTML va CSS,
 * serverda chiziladi: telefonda darhol koʻrinadi, yuklanganda sakramaydi. Har bir qator
 * oʻsha filtrlangan roʻyxatga olib boradi.
 */
export async function ProjectsOverview() {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const [byStatus, byType] = await Promise.all([getProjectStatusBreakdown(), getProjectTypeBreakdown(locale)]);
  const total = PROJECT_STATUS_CHART.reduce((sum, s) => sum + byStatus[s.key], 0);
  if (total === 0) return null;
  const maxType = Math.max(1, ...byType.map((r) => r.count));

  return (
    <Section title={t("dashboard.manager.projectsByStatus")} meta={total}>
      <div className="flex flex-col gap-4 lg:gap-5">
        <Card>
          <div className="flex h-3 gap-0.5 overflow-hidden rounded-[var(--radius-s)]" aria-hidden>
            {PROJECT_STATUS_CHART.filter((s) => byStatus[s.key] > 0).map((s) => (
              <span key={s.key} className="h-full min-w-1" style={{ flex: `${byStatus[s.key]} 1 0%`, background: s.color }} />
            ))}
          </div>
          <ul className="mt-3 grid grid-cols-[repeat(2,minmax(0,auto))] gap-x-3 lg:grid-cols-4 lg:gap-x-8">
            {PROJECT_STATUS_CHART.map((s) => (
              <li key={s.key} className="min-w-0">
                <Link
                  href={`/projects?status=${s.key}`}
                  className="-mx-2 flex min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] px-2 transition-colors [@media(hover:hover)]:hover:bg-[var(--surface-2)]"
                >
                  <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} aria-hidden />
                  <Line className="flex-1 text-[var(--ink-2)] max-sm:text-[length:var(--fs-small)]">{t(`projects.derivedStatus.${s.key}`)}</Line>
                  <span className="shrink-0 font-bold tabular-nums text-[var(--ink)]">{byStatus[s.key]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        {byType.length > 0 && (
          <Card>
            <h3 className="t-h3">{t("dashboard.manager.projectsByType")}</h3>
            <ul className="mt-2 grid grid-cols-1 gap-x-10 md:grid-cols-2">
              {byType.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/projects?typeId=${r.id}`}
                    className="-mx-2 grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-[var(--radius-control)] px-2 py-1.5 transition-colors [@media(hover:hover)]:hover:bg-[var(--surface-2)]"
                  >
                    <Line className="text-[var(--ink-2)]">{r.name}</Line>
                    <span className="font-bold tabular-nums text-[var(--ink)]">{r.count}</span>
                    <span className="col-span-2 h-1.5" aria-hidden>
                      <span
                        className="block h-full min-w-1.5 rounded-r-[4px] bg-[var(--chart-active)]"
                        style={{ width: `${(r.count / maxType) * 100}%` }}
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </Section>
  );
}
