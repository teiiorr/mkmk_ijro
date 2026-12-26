import { notFound, redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { IconArrowRight, IconCalendarDue, IconCalendarEvent, IconMessageCircle, IconUserCheck } from "@tabler/icons-react";
import { Link } from "@/i18n/navigation";
import { BackButton } from "@/components/ui/back-button";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { externalCompanies, projectStages, stageDocuments } from "@/lib/db/schema";
import { getProject } from "@/server/queries/projects";
import { getStageProject } from "@/server/queries/stages";
import { Card } from "@/components/ui-biib/Card";
import { Section } from "@/components/ui-biib/Section";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { InfoRow } from "@/components/projects/info-row";
import { Status } from "@/components/ui-biib/Status";
import { Button } from "@/components/ui-biib/Button";
import { StagePath } from "@/components/projects/stage-path";
import { StudioDocuments } from "@/components/contractor/studio-documents";
import { derivedStatus } from "@/lib/projects/progress";
import { formatDate } from "@/lib/dates";
import { PROJECT_STATUS_TONE } from "@/lib/projects/status-tone";
import { shortName } from "@/lib/names";
import { CurrentStatusEditor } from "@/components/studio/current-status-editor";
import { StageRequestsList } from "@/components/studio/stage-requests";
import { getLatestStatusUpdates, isCompanyStudioOfProject, listStageRequests } from "@/server/queries/studio";
import { desc, eq } from "drizzle-orm";

export default async function ContractorProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const locale = await getLocale();
  const { id } = await params;

  const [myCompany] = await db
    .select({ id: externalCompanies.id })
    .from(externalCompanies)
    .where(eq(externalCompanies.contactEmail, session.user.email))
    .limit(1);
  if (!myCompany) notFound();

  const data = await getProject(id);
  // Asosiy studiya YOKI project_studios a'zoligi (0034) — faqat şu ikkisi.
  if (!data || !(await isCompanyStudioOfProject(id, myCompany.id, data.project.externalCompanyId))) notFound();

  const maxBytes = Number(process.env.MAX_UPLOAD_BYTES ?? 104857600);
  const sp = await getStageProject(id, locale);
  if (!sp) notFound();

  const status = derivedStatus(sp.project.progressPercentage, sp.project.statusOverride);

  const docs = await db
    .select({
      id: stageDocuments.id,
      fileUrl: stageDocuments.fileUrl,
      fileName: stageDocuments.fileName,
      fileSize: stageDocuments.fileSize,
      fileMimeType: stageDocuments.fileMimeType,
      category: stageDocuments.category,
      uploadedAt: stageDocuments.uploadedAt,
    })
    .from(stageDocuments)
    .innerJoin(projectStages, eq(projectStages.id, stageDocuments.stageId))
    .where(eq(projectStages.projectId, id))
    .orderBy(desc(stageDocuments.uploadedAt));
  const folderSuggestions = [...new Set(docs.map((d) => d.category).filter((c): c is string => !!c))];

  // Studiya boshqaruvi: joriy holat va soʻrovlar. Bajarilish foizi va soʻrov tugmalari
  // bosqich sahifasida (oʻzining kanonik joyida).
  const activeStage = sp.stages.find((s) => s.status === "active") ?? null;
  const [statusUpdates, requests] = await Promise.all([
    getLatestStatusUpdates([id]),
    listStageRequests({ projectId: id }),
  ]);
  const lastStatus = statusUpdates.get(id) ?? null;

  return (
    <div>
      <PageHeader
        back={<BackButton fallbackHref="/contractor/projects" />}
        title={sp.project.name}
        status={<Status tone={PROJECT_STATUS_TONE[status]}>{t(`projects.derivedStatus.${status}` as "projects.derivedStatus.in_progress")}</Status>}
        subtitle={sp.type?.name ?? undefined}
        actions={
          activeStage && (
            <Button asChild icon={IconArrowRight} iconPosition="end" className="btn-compact">
              <Link href={`/contractor/projects/${id}/stages/${activeStage.id}`}><span className="btn-text">{t("contractor.openStage")}</span></Link>
            </Button>
          )
        }
      />
      <div className="flex min-w-0 flex-col gap-8 lg:gap-12">
      <Card bare className="overflow-hidden px-4 sm:px-5">
        <ul className="split-list">
          <InfoRow icon={IconCalendarDue} label={t("projects.details.dueDate")} value={sp.project.deadline ? formatDate(sp.project.deadline, locale) : t("projects.stageDeadline.notSet")} aside={<span className="tabular-nums text-[var(--ink-2)]">{sp.project.progressPercentage}%</span>} />
          {sp.project.startDate && <InfoRow icon={IconCalendarEvent} label={t("projects.details.startDate")} value={formatDate(sp.project.startDate, locale)} />}
          {sp.curator && <InfoRow icon={IconUserCheck} label={t("projects.curatorLabel")} value={shortName(sp.curator.fullName)} />}
          <InfoRow icon={IconMessageCircle} label={t("projects.tabs.chat")} value={t("common.open")} href={`/contractor/chats/${id}`} />
        </ul>
        {sp.project.description && <p className="whitespace-pre-wrap border-t border-[var(--line)] py-4 text-[var(--ink-2)]">{sp.project.description}</p>}
      </Card>

      {/* Joriy holat — studiya yozadi, xodimlar panelida darhol koʻrinadi */}
      <CurrentStatusEditor projectId={id} text={sp.project.currentStatus} lastUpdate={lastStatus} canEdit />

      {/* Soʻrovlar — bitta roʻyxat */}
      {requests.length > 0 && (
        <Section title={t("studio.requests.title")}>
          <Card>
            <StageRequestsList requests={requests} showProject linkBase="/contractor/projects" />
          </Card>
        </Section>
      )}

      {/* Qayerdaman — bosqichlar koʻrsatkichi */}
      <Section title={t("projects.stagePath.title")}>
        <StagePath projectId={sp.project.id} stages={sp.stages} basePath="/contractor/projects" />
      </Section>

      {/* Topshirilgan barcha fayllar */}
      <Section title={t("projects.stageDocs.title")}>
        <Card>
          <StudioDocuments projectId={id} documents={docs} suggestions={folderSuggestions} maxBytes={maxBytes} />
        </Card>
      </Section>
      </div>
    </div>
  );
}
