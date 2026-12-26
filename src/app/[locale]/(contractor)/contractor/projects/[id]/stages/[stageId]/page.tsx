import { notFound, redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { IconCalendarDue, IconCalendarEvent, IconFileText, IconLock } from "@tabler/icons-react";
import { BackButton } from "@/components/ui/back-button";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { externalCompanies, projects } from "@/lib/db/schema";
import { getStage } from "@/server/queries/stages";
import { getStageMessages } from "@/server/queries/projects";
import { Card } from "@/components/ui-biib/Card";
import { Section } from "@/components/ui-biib/Section";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { InfoRow } from "@/components/projects/info-row";
import { AddFileButton } from "@/components/files/add-file-button";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { StageDocuments } from "@/components/projects/stage-documents";
import { StageSubmitButton } from "@/components/contractor/stage-submit-button";
import { ProjectChat } from "@/components/projects/project-chat";
import { DeadlineCountdown } from "@/components/tasks/deadline-countdown";
import { formatDate } from "@/lib/dates";
import { eq } from "drizzle-orm";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { StageProgressReporter } from "@/components/studio/stage-progress";
import { StageRequestButtons, StageRequestsList } from "@/components/studio/stage-requests";
import { getLatestStageProgress, isCompanyStudioOfProject, listStageRequests } from "@/server/queries/studio";

export default async function ContractorStageDetailPage({ params }: { params: Promise<{ id: string; stageId: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const locale = await getLocale();
  const { id, stageId } = await params;

  const [myCompany] = await db
    .select({ id: externalCompanies.id })
    .from(externalCompanies)
    .where(eq(externalCompanies.contactEmail, session.user.email))
    .limit(1);
  if (!myCompany) notFound();

  const [projectRow] = await db
    .select({ externalCompanyId: projects.externalCompanyId })
    .from(projects)
    .where(eq(projects.id, id))
    .limit(1);
  // Asosiy studiya YOKI project_studios a'zoligi (0034) — faqat şu ikkisi.
  if (!projectRow || !(await isCompanyStudioOfProject(id, myCompany.id, projectRow.externalCompanyId))) notFound();

  const data = await getStage(stageId, locale);
  if (!data || data.stage.projectId !== id) notFound();

  const s = data.stage;
  const total = data.siblings.length;
  // Koʻrib chiqishni hisobga oluvchi belgi: faol paytda navbat kimdaligini koʻrsatadi.
  const statusMeta: { tone: StatusTone; label: string } =
    s.status === "completed"
      ? { tone: "success", label: t("review.status.accepted") }
      : s.status === "locked"
        ? { tone: "neutral", label: t("projects.stagePath.locked") }
        : s.reviewStatus === "submitted"
          ? { tone: "warning", label: t("review.status.submitted") }
          : s.reviewStatus === "changes_requested"
            ? { tone: "danger", label: t("review.status.changes_requested") }
            : { tone: "info", label: t("review.status.in_progress") };

  const [messages, progressMap, requests] = await Promise.all([
    getStageMessages(id, stageId),
    getLatestStageProgress([stageId]),
    listStageRequests({ stageId }),
  ]);
  const latestProgress = progressMap.get(stageId) ?? null;
  const locked = s.status === "locked";
  const changesRequested = s.status === "active" && s.reviewStatus === "changes_requested";

  return (
    <div>
      <PageHeader
        back={<BackButton fallbackHref={`/contractor/projects/${id}`} />}
        title={s.name}
        subtitle={`${s.projectName}, ${t("projects.stagePath.stageOf", { n: s.orderIndex + 1, total })}`}
        status={<Status tone={statusMeta.tone}>{statusMeta.label}</Status>}
      />
      <div className="flex min-w-0 flex-col gap-8 lg:gap-12">
        <Card bare className="overflow-hidden px-4 sm:px-5">
          <ul className="split-list">
            <InfoRow
              icon={IconCalendarDue}
              label={t("projects.details.dueDate")}
              value={s.plannedDeadline ? formatDate(s.plannedDeadline, locale) : t("projects.stageDeadline.notSet")}
              aside={s.status === "active" && s.plannedDeadline && <DeadlineCountdown deadline={s.plannedDeadline} />}
            />
            {s.plannedStartDate && <InfoRow icon={IconCalendarEvent} label={t("projects.editStage.startDate")} value={formatDate(s.plannedStartDate, locale)} />}
            {s.contractNumber && <InfoRow icon={IconFileText} label={t("projects.fields.contractNumber")} value={s.contractNumber} />}
          </ul>
          {locked && (
            <p className="flex items-center gap-2 border-t border-[var(--line)] py-4 text-[var(--ink-2)]">
              <IconLock className="size-5 shrink-0 text-[var(--accent-text)]" stroke={1.75} aria-hidden />
              {t("projects.stagePath.lockedHint")}
            </p>
          )}
        </Card>

        {/* Nimani tuzatiş kerak: qayta topşirişdan oldin eng muhimi */}
        {changesRequested && s.reviewNote && (
          <Section title={t("review.changesRequestedTitle")} meta={s.reviewedAt ? formatDate(s.reviewedAt, locale) : undefined}>
            <Card>
              <p className="whitespace-pre-wrap text-[var(--ink)] [overflow-wrap:anywhere]">{s.reviewNote}</p>
            </Card>
          </Section>
        )}

        {s.requirements && (
          <Section title={t("review.requirements")}>
            <Card>
              <p className="whitespace-pre-wrap text-[var(--ink)] [overflow-wrap:anywhere]">{s.requirements}</p>
            </Card>
          </Section>
        )}

        {/* Işni topşiriş: fayl qöşiladi, keyin bitta tugma bilan topşiriladi */}
        <Section title={t("projects.stageDocs.title")}>
          <Card className="flex flex-col gap-4">
            <StageDocuments stageId={s.id} documents={data.documents} canManage={false} suggestions={[]} maxBytes={MAX_UPLOAD_BYTES} />
            {!locked && (
              <div className="flex flex-wrap justify-end gap-2">
                <AddFileButton endpoint="studio-docs" params={{ projectId: id, stageId: s.id }} maxBytes={MAX_UPLOAD_BYTES} />
                {s.status === "active" && <StageSubmitButton stageId={s.id} reviewStatus={s.reviewStatus} />}
              </div>
            )}
          </Card>
        </Section>

        {s.status === "active" && (
          <Section title={t("studio.progress.title")}>
            <Card>
              <StageProgressReporter stageId={s.id} latest={latestProgress} />
            </Card>
          </Section>
        )}

        {(s.status === "active" || requests.length > 0) && (
          <Section title={t("studio.requests.title")}>
            <Card className="flex flex-col gap-5">
              {requests.length > 0 && <StageRequestsList requests={requests} />}
              {s.status === "active" && <StageRequestButtons stageId={s.id} currentDeadline={s.plannedDeadline ?? null} />}
            </Card>
          </Section>
        )}

        <Section title={t("projects.tabs.chat")}>
          <ProjectChat projectId={id} stageId={stageId} currentUserId={session.user.id} currentUserName={session.user.fullName} messages={messages} viewerIsContractor />
        </Section>
      </div>
    </div>
  );
}
