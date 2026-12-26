import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { IconFileSpreadsheet, IconMovie, IconPlus } from "@tabler/icons-react";
import { auth } from "@/lib/auth";
import { listProjects } from "@/server/queries/projects";
import { listProjectTypes } from "@/server/queries/stages";
import { canUserEditProjects } from "@/lib/permissions/grants";
import { canSeeMoney } from "@/lib/permissions/money";
import { derivedStatus, type DerivedStatus } from "@/lib/projects/progress";
import { tashkentDayKey } from "@/lib/dates";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Section } from "@/components/ui-biib/Section";
import { ProjectSections } from "@/components/layout/nav/ProjectSections";
import { ProjectCard } from "@/components/projects/project-card";
import { ProjectsFilters } from "@/components/projects/projects-filters";
import { ScrollMemory } from "@/components/scroll-memory";

const STATUSES: readonly DerivedStatus[] = ["in_progress", "not_started", "on_hold", "completed"];

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const [t, locale, sp] = await Promise.all([getTranslations(), getLocale(), searchParams]);
  const param = (key: string) => (typeof sp[key] === "string" && sp[key] !== "all" ? (sp[key] as string).trim() : "");
  const search = param("search");
  const typeId = param("typeId");
  const status = param("status");
  const sort = param("sort");

  const [all, types, canCreate, showMoney] = await Promise.all([
    listProjects({ search }, locale, 1000),
    listProjectTypes(locale),
    canUserEditProjects(session.user),
    canSeeMoney(session.user),
  ]);

  const today = tashkentDayKey(new Date());
  // Bazadan yangisi birinçi keladi; röyxatda esa hujjatdagidek tartib: avval kiritilgani tepada.
  const items = all.reverse().map((p) => {
    const derived = derivedStatus(p.progressPercentage, p.statusOverride);
    return { ...p, derived, atRisk: !!p.deadline && p.deadline < today && derived !== "completed" && derived !== "on_hold" };
  });
  type Item = (typeof items)[number];
  const inStatus = (p: Item) => !status || (status === "at_risk" ? p.atRisk : p.derived === status);
  const inType = (p: Item) => !typeId || p.projectTypeId === typeId;

  const byStatus = items.filter(inStatus);
  const byType = items.filter(inType);
  const shown = byType.filter(inStatus);
  if (sort === "name") shown.sort((a, b) => a.name.localeCompare(b.name, "uz"));
  if (sort === "progress") shown.sort((a, b) => b.progressPercentage - a.progressPercentage);
  if (sort === "deadline") shown.sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"));

  const typeChips = [
    { value: "", label: t("common.all"), count: byStatus.length },
    ...types.map((type) => ({ value: type.id, label: type.name, count: byStatus.filter((p) => p.projectTypeId === type.id).length })).filter((c) => c.count > 0 || c.value === typeId),
  ];
  const statusOptions = [
    { value: "", label: t("projects.filters.allStatuses"), count: byType.length },
    ...STATUSES.map((s) => ({ value: s as string, label: t(`projects.derivedStatus.${s}` as "projects.derivedStatus.in_progress"), count: byType.filter((p) => p.derived === s).length })),
    { value: "at_risk", label: t("projects.atRisk"), count: byType.filter((p) => p.atRisk).length },
  ];

  // Guruhlar hujjatdagidek: badiiy, hujjatli, animatsion va hokazo. Turi yöqlari oxirida.
  const groups = [...types.map((type) => ({ id: type.id, name: type.name })), { id: null, name: t("projects.team.role.other") }]
    .map((group) => ({ ...group, items: shown.filter((p) => (group.id ? p.projectTypeId === group.id : !types.some((type) => type.id === p.projectTypeId))) }))
    .filter((group) => group.items.length > 0);

  const query = new URLSearchParams(Object.entries({ search, typeId, status }).filter(([, value]) => value)).toString();

  return (
    <div>
      <ScrollMemory />
      <PageHeader
        title={t("projects.pageTitle")}
        actions={
          <>
            {showMoney && (
              <Button asChild variant="glass" size="48" icon={IconFileSpreadsheet} className="btn-compact">
                <a href={`/api/export/projects${query ? `?${query}` : ""}`} aria-label="Excel">
                  <span className="btn-text">Excel</span>
                </a>
              </Button>
            )}
            {canCreate && (
              <Button asChild variant="primary" size="48" icon={IconPlus}>
                <Link href="/projects/new">{t("common.add")}</Link>
              </Button>
            )}
          </>
        }
      />

      <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
        <ProjectSections />
        <ProjectsFilters types={typeChips} statuses={statusOptions} />

        {groups.length === 0 ? (
          <Card className="flex flex-col items-center gap-2 py-12 text-center">
            <IconMovie aria-hidden className="size-10 text-[var(--accent-text)]" stroke={1.5} />
            <p className="t-h4 text-[var(--ink)]">{t("projects.empty")}</p>
            <p className="text-[var(--ink-2)]">{t("projects.emptyHint")}</p>
          </Card>
        ) : (
          groups.map((group) => (
            <Section key={group.id ?? "other"} title={group.name} meta={group.items.length}>
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-3">
                {group.items.map((p) => (
                  <li key={p.id} className="min-w-0">
                    <ProjectCard project={{ ...p, needed: showMoney ? p.needed : undefined, currency: p.budgetCurrency }} href={`/projects/${p.id}`} />
                  </li>
                ))}
              </ul>
            </Section>
          ))
        )}
      </div>
    </div>
  );
}
