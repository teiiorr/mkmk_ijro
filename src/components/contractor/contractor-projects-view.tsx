"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { IconMovie } from "@tabler/icons-react";
import { Card } from "@/components/ui-biib/Card";
import { Chips } from "@/components/ui-biib/Chips";
import { SearchInput } from "@/components/ui-biib/SearchInput";
import { ProjectCard } from "@/components/projects/project-card";
import { derivedStatus, type DerivedStatus } from "@/lib/projects/progress";
import { matchesLayoutQuery } from "@/lib/search-layout";

// listProjectsForContractor() qatorlariga mos.
type Proj = {
  id: string;
  name: string;
  statusOverride: string | null;
  progressPercentage: number;
  deadline: string | null;
  posterUrl: string | null;
  activeStageName?: string | null;
  activeStageReviewStatus?: string | null;
};

const STATUSES: readonly DerivedStatus[] = ["in_progress", "not_started", "on_hold", "completed"];

/** Studiya loyihalari: xodimlardagi röyxat bilan bir xil kartoçka, faqat pul körsatilmaydi. */
export function ContractorProjectsView({ projects }: { projects: Proj[] }) {
  const t = useTranslations();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");

  const items = useMemo(() => {
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tashkent" });
    return projects
      .map((p) => {
        const derived = derivedStatus(p.progressPercentage, p.statusOverride);
        const atRisk = !!p.deadline && p.deadline < today && derived !== "completed" && derived !== "on_hold";
        // Navbat studiyada bölsa (öz javobini kutmoqda), loyiha röyxatda tepaga çiqadi.
        const needsYou = derived !== "completed" && !!p.activeStageReviewStatus && p.activeStageReviewStatus !== "submitted";
        return { ...p, derived, atRisk, needsYou };
      })
      .sort((a, b) => Number(b.needsYou) - Number(a.needsYou) || Number(b.atRisk) - Number(a.atRisk) || STATUSES.indexOf(a.derived) - STATUSES.indexOf(b.derived));
  }, [projects]);

  const matches = (p: (typeof items)[number], value: string) => !value || (value === "at_risk" ? p.atRisk : p.derived === value);
  const chips = [
    { value: "", label: t("common.all") },
    ...STATUSES.map((s) => ({ value: s as string, label: t(`projects.derivedStatus.${s}` as "projects.derivedStatus.in_progress") })),
    { value: "at_risk", label: t("projects.atRisk") },
  ]
    .map((c) => ({ ...c, count: items.filter((p) => matches(p, c.value)).length }))
    .filter((c) => c.count > 0 || c.value === "" || c.value === filter);
  const shown = items.filter((p) => matches(p, filter) && (!q.trim() || matchesLayoutQuery(p.name, q.trim())));

  if (projects.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-2 py-12 text-center">
        <IconMovie aria-hidden className="size-10 text-[var(--accent-text)]" stroke={1.5} />
        <p className="font-medium text-[var(--ink)]">{t("contractor.dashboard.noProjects")}</p>
      </Card>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {projects.length > 5 && <SearchInput aria-label={t("common.search")} placeholder={t("common.search")} value={q} onChange={(e) => setQ(e.target.value)} />}
      <Chips label={t("common.status")} items={chips} value={filter} onChange={setFilter} />
      {shown.length === 0 ? (
        <Card className="py-10 text-center text-[var(--ink-2)]">{t("common.noResults")}</Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:gap-4 xl:grid-cols-3">
          {shown.map((p) => (
            <li key={p.id} className="min-w-0">
              <ProjectCard project={{ ...p, directors: p.activeStageName ?? null }} href={`/contractor/projects/${p.id}`} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
