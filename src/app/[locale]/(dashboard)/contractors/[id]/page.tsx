import { notFound, redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { IconClock, IconMail, IconPhone, IconStar } from "@tabler/icons-react";
import { auth } from "@/lib/auth";
import { BackButton } from "@/components/ui/back-button";
import { Card } from "@/components/ui-biib/Card";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { InfoRow } from "@/components/projects/info-row";
import { StudioLogo } from "@/components/contractor/studio-list";
import { phoneLinks } from "@/lib/phones";
import { timeAgo } from "@/lib/dates";
import {
  getContractorDetail,
  getContractorReviewProjects,
  getContractorDocuments,
  getContractorGallery,
  getContractorMessageCounts,
} from "@/server/queries/projects";
import { canUserEditProjects } from "@/lib/permissions/grants";
import { canViewContractorChats, isContractorManager } from "@/lib/permissions/contractors";
import { TaskRows } from "@/components/tasks/task-rows";
import { listTasks } from "@/server/queries/tasks";
import { STUDIO_TABS, type StudioTab } from "@/lib/contractors/studio-tabs";
import { StudioDetailTabs } from "@/components/contractor/studio-detail-tabs";
import { StudioScorecard } from "@/components/contractor/studio-scorecard";
import { StudioInfoCard } from "@/components/contractor/studio-info-card";
import { StudioProjectsList } from "@/components/contractor/studio-projects-list";
import { StudioDocumentsFull } from "@/components/contractor/studio-documents-full";
import { StudioGallery } from "@/components/contractor/studio-gallery";
import { RenameStudioButton, DeleteStudioButton } from "@/components/contractor/studio-crud-dialogs";
import { StudioChatTab } from "./chat-tab";

export default async function ContractorDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ review?: string; tab?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await canViewContractorChats(session.user))) redirect("/dashboard");
  // Boşqaruvçilar tahrirlaydi; egasi ruxsat bergan xodimlar faqat köradi.
  const canManage = isContractorManager(session.user);

  const t = await getTranslations();
  const locale = await getLocale();
  const { id } = await params;
  const { review: autoExpandProjectId, tab } = await searchParams;
  const detail = await getContractorDetail(id);
  if (!detail) notFound();

  const { company, projects: prjs, lastLoginAt } = detail;
  // Körib chiqiş huquqi = körib chiqiş server action'lari qöllaydigan aynan şu tekşiruv.
  const isEditor = await canUserEditProjects(session.user);
  const maxBytes = Number(process.env.MAX_UPLOAD_BYTES ?? 104857600);

  const [reviewProjects, tasks, docs, gallery, msgCounts] = await Promise.all([
    getContractorReviewProjects(id),
    listTasks({ companyId: id }),
    getContractorDocuments(id),
    getContractorGallery(id),
    getContractorMessageCounts(id),
  ]);

  let chatTotal = 0;
  for (const r of msgCounts) chatTotal += Number(r.cnt);
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        className="mb-0"
        back={<BackButton fallbackHref="/contractors" />}
        media={<StudioLogo url={company.logoUrl} />}
        title={company.name}
        subtitle={company.contactPerson ?? undefined}
        actions={
          canManage && (
            <>
              <DeleteStudioButton companyId={company.id} studioName={company.name} hasProjects={prjs.length > 0} />
              <RenameStudioButton companyId={company.id} currentName={company.name} />
            </>
          )
        }
      />

      <Card bare className="overflow-hidden px-4 sm:px-5">
        <ul className="split-list">
          {phoneLinks(company.contactPhone).map((phone) => (
            <InfoRow key={phone.href} icon={IconPhone} label={t("contractors.fields.phone")} value={phone.label} href={phone.href} />
          ))}
          {company.contactEmail && <InfoRow icon={IconMail} label={t("common.email")} value={company.contactEmail} href={`mailto:${company.contactEmail}`} />}
          <InfoRow icon={IconClock} label={t("contractors.lastOnline")} value={lastLoginAt ? timeAgo(lastLoginAt as Date, locale) : t("contractors.neverOnline")} />
          {company.rating && <InfoRow icon={IconStar} label={t("common.rating")} value={Number(company.rating).toFixed(1).replace(".", ",")} />}
        </ul>
      </Card>

      <StudioScorecard companyId={company.id} />

      <StudioDetailTabs
        defaultTab={STUDIO_TABS.includes(tab as StudioTab) ? (tab as StudioTab) : "projects"}
        counts={{ projects: prjs.length, tasks: tasks.length, chat: chatTotal, docs: docs.length, gallery: gallery.length }}
        slots={{
          projects: (
            <StudioProjectsList projects={reviewProjects} isEditor={isEditor} autoExpandProjectId={autoExpandProjectId} maxBytes={maxBytes} />
          ),
          tasks: (
            <Card>
              <TaskRows tasks={tasks} hrefBase="/contractors/tasks" />
            </Card>
          ),
          chat: (
            <StudioChatTab
              companyId={company.id}
              projects={prjs.map((p) => ({ id: p.id, name: p.name }))}
              emptyLabel={t("contractors.detail.noProjects")}
            />
          ),
          docs: (
            <StudioDocumentsFull
              documents={docs.map((d) => ({
                ...d,
                fileSize: d.fileSize as number | null,
                fileMimeType: d.fileMimeType as string | null,
              }))}
            />
          ),
          gallery: (
            <StudioGallery
              images={gallery.map((g) => ({
                id: g.id,
                fileUrl: g.fileUrl,
                fileName: g.fileName,
                uploadedAt: g.uploadedAt,
                projectName: g.projectName,
              }))}
              projects={prjs.map((p) => ({ id: p.id, name: p.name }))}
            />
          ),
          info: (
            <StudioInfoCard
              company={{
                id: company.id,
                contactPerson: company.contactPerson,
                logoUrl: company.logoUrl,
                address: company.address,
                website: company.website,
                specialization: company.specialization,
                ndaAcceptedAt: company.ndaAcceptedAt as Date | null,
                notes: company.notes,
              }}
              canManage={canManage}
            />
          ),
        }}
      />
    </div>
  );
}
