import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { IconInbox } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { StageRequestsList } from "@/components/studio/stage-requests";
import { canViewContractorChats } from "@/lib/permissions/contractors";
import { canUserEditProjects } from "@/lib/permissions/grants";
import { BackToProjects } from "@/components/layout/nav/ProjectSections";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Segmented } from "@/components/ui-biib/Segmented";
import { Card } from "@/components/ui-biib/Card";
import { countPendingRequests, listStageRequests } from "@/server/queries/studio";

export const dynamic = "force-dynamic";

// Xodimlar: studiyalardan kelgan barcha soʻrovlar (muddatni uzaytirish + muammolar) bitta navbatda.
export default async function StudioRequestsQueuePage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await canViewContractorChats(session.user))) redirect("/dashboard");
  const t = await getTranslations();
  const { view } = await searchParams;
  const showAll = view === "all";
  const me = session.user;
  const canDecide = await canUserEditProjects(me);

  const [all, pending] = await Promise.all([listStageRequests({ limit: 200 }), countPendingRequests()]);
  const requests = showAll ? all : all.filter((r) => r.status === "pending");

  return (
    <div>
      <PageHeader
        back={<BackToProjects />}
        title={t("studio.staffQueue.title")}
        tools={
          <Segmented
            items={[
              { href: "/contractors", label: t("contractors.pageTitle"), active: false },
              { href: "/contractors/requests", label: t("studio.staffQueue.link"), active: true, count: pending },
            ]}
          />
        }
      />

      <div className="flex min-w-0 flex-col gap-5">
        {all.length > 0 && (
          <Segmented
            items={[
              { href: "/contractors/requests", label: t("studio.staffQueue.pendingOnly"), active: !showAll, count: pending },
              { href: "/contractors/requests?view=all", active: showAll, label: t("studio.staffQueue.all") },
            ]}
          />
        )}

        <Card>
          {requests.length === 0 ? (
            <EmptyState icon={IconInbox} title={t("studio.staffQueue.empty")} />
          ) : (
            <StageRequestsList requests={requests} canDecide={canDecide} showProject linkBase="/projects" />
          )}
        </Card>
      </div>
    </div>
  );
}
