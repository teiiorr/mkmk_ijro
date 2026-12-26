import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { IconArrowBackUp, IconCalendarCheck, IconCalendarDue, IconCircleCheck, IconProgress } from "@tabler/icons-react";
import { StudioMoney } from "@/components/contractor/studio-money";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui-biib/Card";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { IconTile, Row, Rows, RowText } from "@/components/ui-biib/Rows";
import { Section } from "@/components/ui-biib/Section";
import { Status } from "@/components/ui-biib/Status";
import { DeadlineCountdown } from "@/components/tasks/deadline-countdown";
import { formatDate } from "@/lib/dates";
import { getStudioCompany, getStudioDashboard } from "@/server/queries/studio";

export const dynamic = "force-dynamic";

/** Studiya boş sahifasi: sizdan nima kutilmoqda, yaqin muddatlar, tölovlar. */
export default async function StudioDashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const locale = await getLocale();
  const company = await getStudioCompany(session.user.email);
  if (!company) notFound();

  const d = await getStudioDashboard(company.id);

  return (
    <div>
      <PageHeader title={company.name} />
      <div className="flex min-w-0 flex-col gap-8 lg:gap-12">
        <Section title={t("studio.dashboard.needsAction")} meta={d.actionStages.length || undefined}>
          <Card>
            {d.actionStages.length === 0 ? (
              <EmptyState compact icon={IconCircleCheck} title={t("studio.dashboard.needsActionEmpty")} />
            ) : (
              <Rows>
                {d.actionStages.map((s) => {
                  const changes = s.reviewStatus === "changes_requested";
                  return (
                    <Row key={s.stageId} href={`/contractor/projects/${s.projectId}/stages/${s.stageId}`}>
                      <IconTile icon={changes ? IconArrowBackUp : IconProgress} />
                      <RowText
                        title={s.projectName}
                        sub={[s.stageName, changes && s.reviewNote].filter(Boolean).join(", ")}
                        status={changes ? <Status tone="danger">{t("studio.dashboard.changesRequested")}</Status> : s.deadline && <DeadlineCountdown deadline={s.deadline} />}
                      />
                    </Row>
                  );
                })}
              </Rows>
            )}
          </Card>
        </Section>

        <Section title={t("studio.dashboard.upcoming")} seeAllHref="/contractor/deadlines" seeAllLabel={t("studio.dashboard.viewAll")}>
          <Card>
            {d.deadlines.length === 0 ? (
              <EmptyState compact icon={IconCalendarCheck} title={t("studio.deadlines.empty")} />
            ) : (
              <Rows>
                {d.deadlines.slice(0, 4).map((r) => (
                  <Row key={r.stageId} href={`/contractor/projects/${r.projectId}/stages/${r.stageId}`}>
                    <IconTile icon={IconCalendarDue} />
                    <RowText title={r.projectName} sub={`${r.stageName}, ${formatDate(r.deadline, locale)}`} aside={<DeadlineCountdown deadline={r.deadline} />} />
                  </Row>
                ))}
              </Rows>
            )}
          </Card>
        </Section>

        <Section title={t("studio.dashboard.paymentsSummary")} seeAllHref="/contractor/payments" seeAllLabel={t("studio.dashboard.viewAll")}>
          <StudioMoney totals={d.paymentTotals} />
        </Section>
      </div>
    </div>
  );
}
