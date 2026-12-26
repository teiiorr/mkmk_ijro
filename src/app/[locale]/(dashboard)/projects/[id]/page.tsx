import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import {
  IconBuildingStore,
  IconCalendarDue,
  IconCertificate,
  IconFiles,
  IconMessageCircle,
  IconPencil,
  IconPhone,
  IconReceipt,
  IconSpeakerphone,
  IconUserCheck,
} from "@tabler/icons-react";
import { auth } from "@/lib/auth";
import { getProject, listContractors } from "@/server/queries/projects";
import { getStageProject } from "@/server/queries/stages";
import { getProjectSmeta } from "@/server/queries/smeta";
import { getLatestStageProgress, getLatestStatusUpdates, listStageRequests } from "@/server/queries/studio";
import { canUserEditProjects, hasGrant } from "@/lib/permissions/grants";
import { canSeeMoney } from "@/lib/permissions/money";
import { canViewContractorChats } from "@/lib/permissions/contractors";
import { canUploadProjectDocs } from "@/lib/permissions/project-editors";
import { isOwner } from "@/lib/permissions/owner";
import { derivedStatus } from "@/lib/projects/progress";
import { PROJECT_STATUS_TONE } from "@/lib/projects/status-tone";
import { isProjectGenre } from "@/lib/projects/genres";
import { deadlineRelative, formatDate, tashkentDayKey } from "@/lib/dates";
import { shortName } from "@/lib/names";
import { phoneLinks } from "@/lib/phones";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Disclosure } from "@/components/ui-biib/Disclosure";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Section } from "@/components/ui-biib/Section";
import { Status } from "@/components/ui-biib/Status";
import { InfoRow } from "@/components/projects/info-row";
import { ExpandableText } from "@/components/projects/expandable-text";
import { MoneyCard } from "@/components/projects/money-card";
import { TeamSection } from "@/components/projects/team-section";
import { ProjectStudios } from "@/components/projects/project-studios";
import { ProjectActionsMenu } from "@/components/projects/project-actions-menu";
import { ProjectPoster } from "@/components/projects/project-poster";
import { ProjectDocuments } from "@/components/projects/project-documents";
import { SmetaSection } from "@/components/projects/smeta-section";
import { StagePath } from "@/components/projects/stage-path";
import { CurrentStatusEditor } from "@/components/studio/current-status-editor";
import { StageProgressBadge } from "@/components/studio/stage-progress";
import { StageRequestsList } from "@/components/studio/stage-requests";
import { DeadlineHistoryCard } from "@/components/staff/deadline-slippage/deadline-history-card";

/**
 * Loyiha sahifasi. Telefonda tartib: kim va qaçon (pasport), pul, mazmun, ijodiy jamoa,
 * jarayon, bosqiçlar. Kam kerak narsalar (smeta, hujjatlar) pastda, yopiq holda turadi.
 */
export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const me = session.user;
  const { id } = await params;
  const [t, locale, data] = await Promise.all([getTranslations(), getLocale(), getProject(id)]);
  if (!data) notFound();
  const { project, team, studios, company } = data;

  const [editor, showMoney, canOpenStudios, uploadGrant] = await Promise.all([
    canUserEditProjects(me),
    canSeeMoney(me),
    canViewContractorChats(me),
    hasGrant(me.id, "projects.upload_docs"),
  ]);
  const [sp, smeta, statusUpdates, studioOptions, requests] = await Promise.all([
    project.projectTypeId ? getStageProject(id, locale) : null,
    showMoney ? getProjectSmeta(id) : null,
    getLatestStatusUpdates([id]),
    editor ? listContractors("approved") : [],
    studios.length > 0 ? listStageRequests({ projectId: id }) : [],
  ]);
  const activeStage = sp?.stages.find((s) => s.status === "active") ?? null;
  const studioProgress = activeStage && studios.length > 0 ? ((await getLatestStageProgress([activeStage.id])).get(activeStage.id) ?? null) : null;

  const status = derivedStatus(project.progressPercentage, project.statusOverride);
  const curators = data.curators;
  const directors = team.filter((m) => m.role === "director");
  const phones = phoneLinks(project.contactPhone ?? company?.contactPhone);
  const due = project.deadline ? formatDate(project.deadline, locale) : null;
  const rel = deadlineRelative(project.deadline, undefined, locale);
  const kind = [sp?.type?.name, isProjectGenre(project.genre) ? t(`projects.genre.${project.genre}` as "projects.genre.film") : null].filter(Boolean).join(", ");
  const paymentStage = activeStage ?? sp?.stages.at(-1) ?? null;
  const documents = sp
    ? [...sp.documents.tahlil.map((d) => ({ ...d, kind: "tahlil" as const })), ...sp.documents.xalqaro_tajriba.map((d) => ({ ...d, kind: "xalqaro_tajriba" as const }))]
    : [];

  return (
    <div>
      <PageHeader
        back={<BackButton fallbackHref="/projects" />}
        title={project.name}
        subtitle={kind || undefined}
        status={<Status tone={PROJECT_STATUS_TONE[status]}>{t(`projects.derivedStatus.${status}` as "projects.derivedStatus.in_progress")}</Status>}
        actions={
          editor && (
            <>
              <ProjectActionsMenu
                projectId={id}
                onHold={project.statusOverride === "on_hold"}
                inProgress={project.statusOverride === "in_progress"}
                showInProgress={project.statusOverride !== "on_hold" && (project.progressPercentage === 0 || project.statusOverride === "in_progress")}
                canDelete={["direktor", "orinbosar", "koordinator"].includes(me.position)}
              />
              <Button asChild variant="primary" size="48" icon={IconPencil} className="btn-compact">
                <Link href={`/projects/${id}/edit`}>
                  <span className="btn-text">{t("projects.edit.button")}</span>
                </Link>
              </Button>
            </>
          )
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(20rem,25rem)] xl:items-start xl:gap-8">
        {/* Telefonda birinçi, kompyuterda öng ustun */}
        <div className="stagger flex min-w-0 flex-col gap-4 xl:order-2">
          <Card bare className="px-4 sm:px-5">
            <ul className="divide-y divide-[var(--line)]">
              {directors.length > 0 && <InfoRow icon={IconSpeakerphone} label={t("projects.fields.director")} value={directors.map((d) => d.fullName).join(", ")} />}
              {(studios.length > 0 || editor) && (
                <ProjectStudios projectId={id} studios={studios.map(({ id: studioId, name }) => ({ id: studioId, name }))} options={studioOptions.map((c) => ({ id: c.id, name: c.name }))} canOpen={canOpenStudios} canEdit={editor} />
              )}
              {phones.map((phone) => (
                <InfoRow key={phone.href} icon={IconPhone} label={project.contactNote || t("projects.fields.contactPhone")} value={phone.label} href={phone.href} />
              ))}
              {due && (
                <InfoRow
                  icon={IconCalendarDue}
                  label={t("projects.fields.deadline")}
                  value={due}
                  aside={status !== "completed" && rel.text !== due && <span className={rel.tone === "overdue" ? "font-medium text-[var(--danger)]" : "text-[var(--ink-2)]"}>{rel.text}</span>}
                />
              )}
              {project.legalBasis && <InfoRow icon={IconCertificate} label={t("projects.fields.legalBasis")} value={project.legalBasis} />}
              {curators.length > 0 && <InfoRow icon={IconUserCheck} label={t("projects.curatorLabel")} value={curators.map((c) => shortName(c.fullName)).join(", ")} />}
            </ul>
            {canOpenStudios && studios.length > 0 && (
              <div className="flex justify-end border-t border-[var(--line)] py-3">
                <Button asChild variant="glass" size="48" icon={IconMessageCircle}>
                  <Link href={`/contractors/${studios[0].id}/chat/${id}`}>{t("projects.tabs.chat")}</Link>
                </Button>
              </div>
            )}
          </Card>

          {showMoney && (
            <MoneyCard
              needed={project.budget != null ? Number(project.budget) : sp?.totals.planned || null}
              paid={sp?.totals.paid ?? 0}
              currency={project.budgetCurrency}
              sponsor={project.fundingSource === "sponsor"}
              stageId={editor ? (paymentStage?.id ?? null) : null}
            />
          )}

          {(project.posterUrl || editor) && <ProjectPoster projectId={id} posterUrl={project.posterUrl} name={project.name} canManage={editor} />}
        </div>

        <div className="flex min-w-0 flex-col gap-8 xl:order-1">
          {project.description && (
            <Section title={t("projects.fields.description")}>
              <Card>
                <ExpandableText text={project.description} />
              </Card>
            </Section>
          )}

          <TeamSection projectId={id} members={team} canEdit={editor} />

          <CurrentStatusEditor projectId={id} text={project.currentStatus} lastUpdate={statusUpdates.get(id) ?? null} canEdit />

          {requests.length > 0 && (
            <Section title={t("studio.requests.title")}>
              <Card>
                <StageRequestsList requests={requests} canDecide={editor || isOwner(me.email) || curators.some((c) => c.id === me.id)} linkBase="/projects" />
              </Card>
            </Section>
          )}

          {sp && (
            <Section title={t("projects.stagePath.title")}>
              <StagePath projectId={id} stages={sp.stages} />
              {studioProgress && (
                <Card className="mt-3">
                  <StageProgressBadge data={studioProgress} />
                </Card>
              )}
            </Section>
          )}

          <div className="flex flex-col gap-3">
            <Disclosure title={t("projects.documents.title")} icon={IconFiles} count={documents.length}>
              <ProjectDocuments projectId={id} documents={documents} canAdd={canUploadProjectDocs(me.email) || editor || uploadGrant} canDelete={editor} maxBytes={MAX_UPLOAD_BYTES} />
            </Disclosure>
            {smeta && (
              <Disclosure title={t("projects.smeta.title")} icon={IconReceipt}>
                <SmetaSection projectId={id} smeta={smeta} currency={project.budgetCurrency} canEdit={editor} />
              </Disclosure>
            )}
            <DeadlineHistoryCard projectId={id} locale={locale} />
          </div>
        </div>
      </div>
    </div>
  );
}
