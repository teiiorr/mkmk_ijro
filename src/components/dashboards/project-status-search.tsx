"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { IconArrowRight, IconSearch } from "@tabler/icons-react";
import { Link } from "@/i18n/navigation";
import { Card } from "@/components/ui-biib/Card";
import { Button } from "@/components/ui-biib/Button";
import { Input } from "@/components/ui-biib/Input";
import { Rows, Row, RowText } from "@/components/ui-biib/Rows";
import { Status } from "@/components/ui-biib/Status";
import type { DerivedStatus } from "@/lib/projects/progress";
import { latestProcessLine } from "@/lib/projects/process";
import { PROJECT_STATUS_TONE } from "@/lib/projects/status-tone";
import { matchesLayoutQuery } from "@/lib/search-layout";

export type ProjectStatusRow = {
  id: string;
  name: string;
  currentStatus: string | null;
  status: DerivedStatus;
};

/** Avval bir ekranga sigʻadigan qism, keyin tugma bilan yana shuncha. Ichki skroll yoʻq. */
const FIRST = 5;
const STEP = 15;

export function ProjectStatusSearch({ projects }: { projects: ProjectStatusRow[] }) {
  const t = useTranslations();
  const [q, setQ] = useState("");
  const [visible, setVisible] = useState(FIRST);
  const term = q.trim();

  const rows = useMemo(() => {
    if (!term) return projects.filter((p) => latestProcessLine(p.currentStatus));
    return projects.filter(
      (p) => matchesLayoutQuery(p.name, term) || matchesLayoutQuery(p.currentStatus ?? "", term),
    );
  }, [projects, term]);

  const shown = rows.slice(0, visible);
  const left = rows.length - shown.length;

  return (
    <Card>
      <div className="relative mb-4">
        <IconSearch className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-[var(--ink-3)]" aria-hidden />
        <Input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setVisible(FIRST);
          }}
          placeholder={t("dashboard.currentStatus.search")}
          aria-label={t("dashboard.currentStatus.search")}
          enterKeyHint="search"
          autoComplete="off"
          className="pl-11"
        />
      </div>

      {rows.length === 0 ? (
        <p className="py-6 text-center t-small text-[var(--ink-3)]">
          {term ? t("common.noResults") : t("dashboard.currentStatus.empty")}
        </p>
      ) : (
        <Rows>
          {shown.map((p) => (
            <Row key={p.id} href={`/projects/${p.id}`}>
              <RowText
                title={p.name}
                sub={latestProcessLine(p.currentStatus) ?? t("dashboard.currentStatus.notSet")}
                status={<Status tone={PROJECT_STATUS_TONE[p.status]}>{t(`projects.derivedStatus.${p.status}`)}</Status>}
              />
            </Row>
          ))}
        </Rows>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {left > 0 && (
          <Button variant="ghost" size="40" onClick={() => setVisible((v) => v + STEP)}>
            {t("dashboard.currentStatus.more", { n: Math.min(STEP, left) })}
          </Button>
        )}
        <Button asChild variant="glass" size="40" icon={IconArrowRight} iconPosition="end">
          <Link href="/projects" aria-label={`${t("common.all")}: ${t("nav.projects")}`}>{t("common.all")}</Link>
        </Button>
      </div>
    </Card>
  );
}
