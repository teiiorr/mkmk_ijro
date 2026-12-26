import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { IconCalendarCheck } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui-biib/Card";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Row, Rows, RowText } from "@/components/ui-biib/Rows";
import { DeadlineCountdown } from "@/components/tasks/deadline-countdown";
import { getStudioCompany, getStudioDeadlines } from "@/server/queries/studio";
import { monthShort } from "@/lib/dates";

export const dynamic = "force-dynamic";

// Studiya: yakunlanmagan bosqichlarning muddatlari — eng yaqini birinchi.
export default async function StudioDeadlinesPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const locale = await getLocale();
  const company = await getStudioCompany(session.user.email);
  if (!company) notFound();

  const rows = await getStudioDeadlines(company.id);

  return (
    <div>
      <PageHeader title={t("studio.deadlines.title")} />
      <Card>
        {rows.length === 0 ? (
          <EmptyState icon={IconCalendarCheck} title={t("studio.deadlines.empty")} />
        ) : (
          <Rows>
            {rows.map((r) => (
              <Row key={r.stageId} href={`/contractor/projects/${r.projectId}/stages/${r.stageId}`}>
                <span className="grid size-11 shrink-0 place-content-center rounded-[var(--radius-control)] bg-[var(--surface-2)] text-center">
                  <span className="font-semibold leading-tight tabular-nums text-[var(--ink)]">{r.deadline.slice(8, 10)}</span>
                  {/* Oyning qisqa nomi sana satridan (YYYY-MM-DD): vaqt mintaqasi va Intl'ga boğliq emas. */}
                  <span className="t-small leading-tight text-[var(--ink-3)]">{monthShort(Number(r.deadline.slice(5, 7)) - 1, locale)}</span>
                </span>
                <RowText
                  title={r.projectName}
                  sub={`${r.stageName}, ${t(r.status === "active" ? "studio.deadlines.active" : "studio.deadlines.locked")}`}
                  aside={<DeadlineCountdown deadline={r.deadline} />}
                />
              </Row>
            ))}
          </Rows>
        )}
      </Card>
    </div>
  );
}
