import { redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { timeAgo } from "@/lib/dates";
import { listContractorsWithProjects } from "@/server/queries/projects";
import { getReviewQueue } from "@/server/queries/stages";
import { CreateStudioButton } from "@/components/contractor/studio-crud-dialogs";
import { StudioList } from "@/components/contractor/studio-list";
import { ReviewQueuePanel } from "@/components/contractor/review-queue-panel";
import { canViewContractorChats, isContractorManager } from "@/lib/permissions/contractors";
import { BackToProjects } from "@/components/layout/nav/ProjectSections";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Segmented } from "@/components/ui-biib/Segmented";
import { countPendingRequests } from "@/server/queries/studio";

export default async function ContractorsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const locale = await getLocale();
  if (!(await canViewContractorChats(session.user))) redirect("/dashboard");
  const canManage = isContractorManager(session.user);

  const [rows, reviewGroups, pendingRequests] = await Promise.all([listContractorsWithProjects(), getReviewQueue(), countPendingRequests()]);

  return (
    <div>
      <PageHeader
        back={<BackToProjects />}
        title={t("contractors.pageTitle")}
        actions={canManage && <CreateStudioButton />}
        tools={
          <Segmented
            items={[
              { href: "/contractors", label: t("contractors.pageTitle"), active: true },
              { href: "/contractors/requests", label: t("studio.staffQueue.link"), active: false, count: pendingRequests },
            ]}
          />
        }
      />

      <div className="flex min-w-0 flex-col gap-8 lg:gap-12">
        {canManage && <ReviewQueuePanel groups={reviewGroups} />}

        <StudioList
          studios={rows.map((c) => ({
            id: c.id,
            name: c.name,
            contactPerson: c.contactPerson,
            contactPhone: c.contactPhone,
            status: c.status,
            logoUrl: c.logoUrl,
            projects: c.projects.map(({ id, name }) => ({ id, name })),
            waiting: c.waiting,
            lastOnline: c.lastLoginAt ? timeAgo(c.lastLoginAt, locale) : null,
          }))}
        />
      </div>
    </div>
  );
}
