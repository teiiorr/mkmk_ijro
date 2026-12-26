import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users as usersTbl } from "@/lib/db/schema";
import { getTask, listAssignableUsers, listTaskTypeSuggestions } from "@/server/queries/tasks";
import { mergeTaskTypeSuggestions } from "@/lib/tasks/task-types";
import { getTaskDeadlineRequests } from "@/server/queries/task-history";
import { getNudgeStats } from "@/server/queries/task-control";
import { EditTaskButton } from "@/components/staff/task-edit/edit-task-button";
import { DeleteTaskButton } from "@/components/tasks/delete-task-button";
import { DeadlineRequestsCard } from "@/components/staff/task-edit/deadline-requests-card";
import { TaskHistoryCard } from "@/components/staff/task-edit/task-history-card";
import { Card } from "@/components/ui-biib/Card";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Button } from "@/components/ui/button";
import { CommentsSection } from "@/components/tasks/comments-section";
import { TaskAttachments } from "@/components/tasks/attachments-section";
import { canAddTaskAttachments } from "@/lib/tasks/attachments";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { TaskHeaderCard } from "@/components/tasks/task-header-card";
import { AssigneesCard, type AssigneeItem } from "@/components/tasks/assignees-card";
import { MyResponseCard } from "@/components/tasks/my-response-card";
import { officeToPdfAvailable } from "@/lib/files/to-pdf";
import { IconPrinter as Printer } from "@tabler/icons-react";
import { BackButton } from "@/components/ui/back-button";
import { ShareTaskChatButton } from "@/components/tasks/share-task-chat-button";
import { isTaskSupervisor } from "@/lib/permissions/task-supervisors";
import { isOwner } from "@/lib/permissions/owner";
import { fishkaSeries } from "@/lib/tasks/fishka-format";
import { nextFishkaNumber } from "@/lib/tasks/fishka";
import { canViewTask, type TaskViewer } from "@/server/queries/task-access";
import { listContributions, listMentionRequests, type ContributionItem } from "@/server/queries/task-contributions";
import { HelpRequestCard, IncomingHelpCard, type HelpFileView } from "@/components/tasks/help-files";
import { MarkTaskViewed } from "@/components/tasks/mark-task-viewed";

export default async function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const locale = await getLocale();

  const { id } = await params;
  const data = await getTask(id);
  if (!data) notFound();
  // Begona topşiriq havola orqali ham oçilmaydi (Ijro nazorati doirasi bilan bir xil qoida).
  const viewer: TaskViewer = {
    id: session.user.id,
    email: session.user.email ?? "",
    position: session.user.position,
    departmentId: session.user.departmentId ?? null,
  };
  if (!(await canViewTask(viewer, id))) notFound();

  const me = session.user;
  const isCreator = data.task.createdByUserId === me.id;
  const myAssignment = data.assignees.find((a) => a.userId === me.id);
  const isAssignee = !!myAssignment;
  // Tahrirlash, muddat so'rovlarini hal qilish va eslatish — topshiriq beruvchi yoki rahbariyat.
  const canManage = isCreator || ["direktor", "orinbosar"].includes(me.position);
  // Topşiriq nazoratçisi istalgan topşiriqni yopadi va ijroçi nomidan javob yozadi.
  const supervisor = await isTaskSupervisor(me);
  const isParticipant = isCreator || isAssignee || ["direktor", "orinbosar"].includes(me.position);
  const owner = isOwner(me.email);
  const fileViewer = { id: me.id, position: me.position, owner, supervisor };
  const canAddFiles = canAddTaskAttachments(fileViewer, {
    createdByUserId: data.task.createdByUserId,
    assigneeIds: data.assignees.map((a) => a.userId),
  });
  // "Xat"/"XDFU" turida fishka faqat nazoratçi yuklaganda qöyiladi: unga "Xat" uyaçasi va
  // keyingi raqam körsatiladi, boşqalarga oddiy hujjatlar bloki.
  const series = fishkaSeries(data.task.taskType);
  const fishkaNext = series && canAddFiles && supervisor ? await nextFishkaNumber(series, data.task.id) : null;
  // Muddat UTC yarim tunda saqlanadi → Toshkent sanasi (YYYY-MM-DD).
  const deadlineDate = data.task.deadline
    ? new Date(new Date(data.task.deadline as Date).getTime() + 5 * 3600e3).toISOString().slice(0, 10)
    : null;
  // Sharhda belgilangan xodim yordam faylini belgilagan kişiga yuboradi (studiya bu oqimda yöq).
  const helpEnabled = me.position !== "kontragent";
  const [requests, nudgeStats, people, usedTypes, helpRequests, contributions] = await Promise.all([
    getTaskDeadlineRequests(id),
    canManage ? getNudgeStats(id) : Promise.resolve({} as Record<string, { count: number; lastAt: string | null }>),
    canManage ? listAssignableUsers(me.id, me.position, me.departmentId) : Promise.resolve([]),
    canManage ? listTaskTypeSuggestions() : Promise.resolve([] as string[]),
    helpEnabled ? listMentionRequests(id, me.id) : Promise.resolve([]),
    helpEnabled ? listContributions(id, me.id) : Promise.resolve([] as ContributionItem[]),
  ]);
  const taskClosed = data.task.status === "completed";
  const toHelpView = (c: ContributionItem): HelpFileView => ({
    id: c.id,
    fromUserId: c.fromUserId,
    fromName: c.fromName,
    fromAvatarUrl: c.fromAvatarUrl,
    toUserId: c.toUserId,
    toName: c.toName,
    note: c.note,
    fileName: c.fileName,
    fileSize: c.fileSize,
    status: c.status,
    usedAsResponseAt: c.usedAsResponseAt?.toISOString() ?? null,
    createdAt: c.createdAt.toISOString(),
  });
  const sentHelp = contributions.filter((c) => c.fromUserId === me.id).map(toHelpView);
  const incomingHelp = contributions.filter((c) => c.toUserId === me.id).map(toHelpView);
  const myPending = requests.find((r) => r.requestedById === me.id && r.status === "pending");

  const assigneesForCard: AssigneeItem[] = data.assignees.map((a) => ({
    userId: a.userId,
    fullName: a.fullName,
    position: a.position,
    departmentName: a.departmentName,
    avatarUrl: a.avatarUrl,
    status: a.status as AssigneeItem["status"],
    responseText: a.responseText,
    responseFileUrl: a.responseFileUrl,
    responseFileName: a.responseFileName,
    responseSubmittedAt: a.responseSubmittedAt as Date | null,
    completedAt: a.completedAt as Date | null,
    viewedAt: a.viewedAt as Date | null,
    updatedAt: a.updatedAt as Date,
  }));

  const allUsers = await db
    .select({ id: usersTbl.id, fullName: usersTbl.fullName, avatarUrl: usersTbl.avatarUrl })
    .from(usersTbl)
    .where(sql`${usersTbl.status} = 'active' AND ${usersTbl.hidden} = false`)
    .orderBy(usersTbl.fullName);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={data.task.title}
        back={<BackButton fallbackHref="/tasks" />}
        actions={
          <>
            {canManage && (
              <EditTaskButton
                task={{ id: data.task.id, title: data.task.title, description: data.task.description, priority: data.task.priority, deadlineDate, status: data.task.status, documentNumber: data.task.documentNumber, taskType: data.task.taskType, workType: data.task.workType }}
                assignees={data.assignees.map((a) => ({ userId: a.userId, fullName: a.fullName, avatarUrl: a.avatarUrl, status: a.status, hasResponse: !!a.responseSubmittedAt }))}
                people={people}
                taskTypes={mergeTaskTypeSuggestions(usedTypes)}
                documents={
                  canAddFiles ? (
                    <TaskAttachments
                      bare
                      taskId={data.task.id}
                      items={data.attachments}
                      canAdd
                      viewer={fileViewer}
                      createdByUserId={data.task.createdByUserId}
                      maxBytes={MAX_UPLOAD_BYTES}
                      fishkaNext={fishkaNext}
                      fishkaSeries={series}
                    />
                  ) : undefined
                }
              />
            )}
            {data.task.projectId && <ShareTaskChatButton taskId={data.task.id} />}
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <a href={`/api/export/task/${data.task.id}`} target="_blank">
                <Printer className="size-4" /> {t("tasks.print")}
              </a>
            </Button>
            {owner && <DeleteTaskButton taskId={data.task.id} title={data.task.title} />}
          </>
        }
      />

      <div className="flex min-w-0 flex-col gap-5">
      {myAssignment && !myAssignment.viewedAt && <MarkTaskViewed taskId={data.task.id} />}
      <TaskHeaderCard
        creator={data.creator}
        task={{
          title: data.task.title,
          description: data.task.description,
          status: data.task.status,
          priority: data.task.priority,
          deadline: data.task.deadline as Date | null,
          createdAt: data.task.createdAt,
          registrationNumber: data.task.registrationNumber,
          documentNumber: data.task.documentNumber,
          taskType: data.task.taskType,
          workType: data.task.workType,
        }}
        projectName={data.project?.name ?? null}
      />

      {/* Hujjatlar topşiriq mazmunidan keyin darhol: ijroçi avval nimani bajarişni va qaysi fayllar bilan işlaşni köradi. */}
      {(data.attachments.length > 0 || canAddFiles) && (
        <TaskAttachments
          taskId={data.task.id}
          items={data.attachments}
          canAdd={canAddFiles}
          viewer={fileViewer}
          createdByUserId={data.task.createdByUserId}
          maxBytes={MAX_UPLOAD_BYTES}
          fishkaNext={fishkaNext}
          fishkaSeries={series}
        />
      )}

      {(helpRequests.length > 0 || sentHelp.length > 0) && (
        <HelpRequestCard
          taskId={data.task.id}
          requests={helpRequests.map((r) => ({
            requesterId: r.requesterId,
            requesterName: r.requesterName,
            requesterAvatarUrl: r.requesterAvatarUrl,
            content: r.content,
            createdAt: r.createdAt.toISOString(),
          }))}
          sent={sentHelp}
          maxBytes={MAX_UPLOAD_BYTES}
          taskClosed={taskClosed}
        />
      )}

      {isAssignee && myAssignment && (
        <MyResponseCard
          convertsOffice={await officeToPdfAvailable()}
          taskId={data.task.id}
          myStatus={myAssignment.status}
          responseText={myAssignment.responseText}
          responseFileUrl={myAssignment.responseFileUrl}
          responseFileName={myAssignment.responseFileName}
          responseSubmittedAt={myAssignment.responseSubmittedAt as Date | null}
          deadlineDate={deadlineDate}
          pendingDeadlineRequest={myPending ? { id: myPending.id, requestedDate: myPending.requestedDate, reason: myPending.reason } : null}
          taskClosed={taskClosed}
        />
      )}

      {incomingHelp.length > 0 && <IncomingHelpCard items={incomingHelp} canRespond={isAssignee && !taskClosed} />}

      <AssigneesCard
        taskId={data.task.id}
        currentUserId={me.id}
        isCreator={isCreator}
        items={assigneesForCard}
        nudgeStats={nudgeStats}
        canNudge={canManage && data.task.status !== "completed"}
        canManage={canManage}
        taskClosed={data.task.status === "completed"}
        supervisor={supervisor}
      />

      {requests.length > 0 && <DeadlineRequestsCard requests={requests} canDecide={canManage && data.task.status !== "completed"} locale={locale} />}

      {data.task.rejectionReason && (
        <Card>
          <p className="t-micro font-medium text-[var(--danger)] mb-1">{t("tasks.sections.rejectionReason")}</p>
          <p className="text-sm text-[var(--ink)]">{data.task.rejectionReason}</p>
        </Card>
      )}

      {data.dependencies.length > 0 && (
        <Card>
          <h3 className="mb-3 font-[family-name:var(--font-ui)] text-[1.0625rem] font-bold tracking-tight text-[var(--ink)]">{t("tasks.sections.dependencies")}</h3>
          <ul className="space-y-1 text-sm">
            {data.dependencies.map((d) => (
              <li key={d.id}>
                <Link href={`/tasks/${d.dependsOnTaskId}`} className="font-medium text-[var(--ink)] hover:text-[var(--tint)] hover:underline">{d.dependsOnTitle}</Link>{" "}
                <span className="text-[var(--ink-3)]">— {t(`status.${d.dependsOnStatus}` as "status.completed")}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <h3 className="mb-3 font-[family-name:var(--font-ui)] text-[1.0625rem] font-bold tracking-tight text-[var(--ink)]">{t("tasks.sections.comments")}</h3>
        <CommentsSection taskId={data.task.id} comments={data.comments} users={allUsers} />
      </Card>

      {isParticipant && (
        <Suspense fallback={null}>
          <TaskHistoryCard taskId={id} taskCreatedAt={data.task.createdAt} locale={locale} />
        </Suspense>
      )}
      </div>
    </div>
  );
}
