import { notFound, redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { IconCalendarDue, IconCalendarEvent, IconCash, IconFileText, IconLock, IconUserCheck } from "@tabler/icons-react";
import { BackButton } from "@/components/ui/back-button";
import { auth } from "@/lib/auth";
import { getStage } from "@/server/queries/stages";
import { listAssignableUsers } from "@/server/queries/tasks";
import { Card } from "@/components/ui-biib/Card";
import { Section } from "@/components/ui-biib/Section";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { InfoRow } from "@/components/projects/info-row";
import { moneyText } from "@/lib/money-text";
import { StageDocuments } from "@/components/projects/stage-documents";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { MONEY_MASK } from "@/lib/permissions/project-editors";
import { canUserEditProjects } from "@/lib/permissions/grants";
import { canSeeMoney } from "@/lib/permissions/money";
import { StagePayments } from "@/components/projects/stage-payments";
import { ReopenStageButton } from "@/components/projects/reopen-stage-button";
import { StageReviewBar } from "@/components/projects/stage-review-bar";
import { EditStageDialog } from "@/components/projects/edit-stage-dialog";
import { DeadlineCountdown } from "@/components/tasks/deadline-countdown";
import { formatDate } from "@/lib/dates";
import { localizeName } from "@/lib/names";
import { StageProgressBadge } from "@/components/studio/stage-progress";
import { StageRequestsList } from "@/components/studio/stage-requests";
import { getLatestStageProgress, listStageRequests } from "@/server/queries/studio";
import { isOwner } from "@/lib/permissions/owner";

export default async function StageDetailPage({ params }: { params: Promise<{ id: string; stageId: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const locale = await getLocale();
  const { id, stageId } = await params;
  const data = await getStage(stageId, locale);
  if (!data || data.stage.projectId !== id) notFound();

  const me = session.user;
  // Bosqiçni özgartiriş = qat'iy allowlist YOKI owner bergan huquq.
  const canManage = await canUserEditProjects(me);
  const canManagePayments = canManage;
  // Byudjet va tölov summalari "money" allowlistidagilarga YOKI huquq berilganlarga körsatiladi.
  const showMoney = await canSeeMoney(me);
  // "Mas'ul" tanlagiçi uçun tayinlanadigan foydalanuvçilar — faqat menejerlar uçun.
  const assignable = canManage ? await listAssignableUsers() : [];

  const s = data.stage;
  // Pulni körmaydiganlarga faktura nomi va havolasi yuborilmaydi, faqat soni: fayllarning özi ham ularga yopiq.
  const payments = showMoney
    ? data.payments
    : data.payments.map((p) => ({ ...p, invoices: [], invoiceCount: p.invoices.length }));
  // Studiya hamkorligi: shu bosqich bo'yicha studiya progressi va so'rovlari.
  const [progressMap, stageReqs] = await Promise.all([
    getLatestStageProgress([stageId]),
    listStageRequests({ stageId }),
  ]);
  const studioProgress = progressMap.get(stageId) ?? null;
  const canDecideRequests = canManage || isOwner(me.email);
  const total = data.siblings.length;
  // Faqat eng oxirgi yakunlangan bosqiçni qayta oçiş mumkin (reopenStage'dagi tekşiruvga mos keladi).
  const lastCompleted = [...data.siblings].reverse().find((x) => x.status === "completed");
  const isLastCompleted = s.status === "completed" && lastCompleted?.id === s.id;
  const submitted = s.reviewStatus === "submitted";
  const statusMeta: { tone: StatusTone; label: string } =
    s.status === "completed"
      ? { tone: "success", label: t("projects.stagePath.done") }
      : s.status === "active"
        ? { tone: "info", label: t("projects.stagePath.active") }
        : { tone: "neutral", label: t("projects.stagePath.locked") };

  const hasFacts = [s.responsibleName, s.plannedDeadline, s.plannedStartDate, s.plannedAmount, s.contractNumber].some((v) => v != null && v !== "");
  const canReview = canManage && s.status === "active";

  return (
    <div>
      <PageHeader
        back={<BackButton fallbackHref={`/projects/${id}`} />}
        title={s.name}
        subtitle={`${s.projectName}, ${t("projects.stagePath.stageOf", { n: s.orderIndex + 1, total })}`}
        status={<Status tone={statusMeta.tone}>{statusMeta.label}</Status>}
        actions={
          <>
            {canManage && (
              <EditStageDialog
                stage={{ id: s.id, name: s.name, plannedStartDate: s.plannedStartDate, plannedDeadline: s.plannedDeadline, plannedAmount: s.plannedAmount, contractNumber: s.contractNumber, responsibleUserId: s.responsibleUserId }}
                users={assignable}
              />
            )}
            {canManage && isLastCompleted && <ReopenStageButton stageId={s.id} />}
          </>
        }
      />

      <div className="flex min-w-0 flex-col gap-8 lg:gap-12">
        {(hasFacts || canReview || s.status === "locked") && (
        <Card bare className="overflow-hidden px-4 sm:px-5">
          <ul className="split-list empty:hidden">
            {s.responsibleName && <InfoRow icon={IconUserCheck} label={t("projects.fields.responsible")} value={localizeName(s.responsibleName, locale)} />}
            {s.plannedDeadline && (
              <InfoRow
                icon={IconCalendarDue}
                label={t("projects.editStage.endDate")}
                value={formatDate(s.plannedDeadline, locale)}
                aside={s.status === "active" && <DeadlineCountdown deadline={s.plannedDeadline} />}
              />
            )}
            {s.plannedStartDate && <InfoRow icon={IconCalendarEvent} label={t("projects.editStage.startDate")} value={formatDate(s.plannedStartDate, locale)} />}
            {s.plannedAmount != null && <InfoRow icon={IconCash} label={t("projects.editStage.budget")} value={showMoney ? moneyText(t, s.plannedAmount, "UZS") : MONEY_MASK} />}
            {s.contractNumber && <InfoRow icon={IconFileText} label={t("projects.fields.contractNumber")} value={s.contractNumber} />}
          </ul>

          {s.status === "locked" && (
            <p className="-mt-px flex items-center gap-2 border-t border-[var(--line)] py-4 text-[var(--ink-2)]">
              <IconLock className="size-5 shrink-0 text-[var(--accent-text)]" stroke={1.75} aria-hidden />
              {t("projects.stagePath.lockedHint")}
            </p>
          )}

          {/* Keyingi qadam: bitta aniq amal */}
          {canReview && (
            <div className="-mt-px border-t border-[var(--line)] py-4">
              {!submitted && s.mergeWithNext && <p className="mb-3 text-[var(--ink-2)]">{t("projects.stageActions.mergeHint")}</p>}
              <StageReviewBar stageId={s.id} reviewStatus={s.reviewStatus} />
            </div>
          )}
        </Card>
        )}

        {/* Studiya: bajarilish foizi + so'rovlar (muddat / muammo) */}
        {(studioProgress || stageReqs.length > 0) && (
          <Section title={t("conversation.studio")}>
            <Card className="flex flex-col gap-5">
              {studioProgress && <StageProgressBadge data={studioProgress} />}
              {stageReqs.length > 0 && (
                <div className={studioProgress ? "border-t border-[var(--line)] pt-5" : ""}>
                  <StageRequestsList requests={stageReqs} canDecide={canDecideRequests} />
                </div>
              )}
            </Card>
          </Section>
        )}

        {/* Hujjatlar + Tölovlar keng ekranlarda yonma-yon */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start lg:gap-12">
          <Section title={t("projects.stageDocs.title")}>
            <Card>
              <StageDocuments stageId={s.id} documents={data.documents} canManage={canManage} suggestions={data.categorySuggestions} maxBytes={MAX_UPLOAD_BYTES} />
            </Card>
          </Section>

          <Section title={t("projects.stagePayments.title")}>
            <Card>
              <StagePayments stageId={s.id} payments={payments} plannedAmount={s.plannedAmount} canManage={canManagePayments} showMoney={showMoney} />
            </Card>
          </Section>
        </div>
      </div>
    </div>
  );
}
