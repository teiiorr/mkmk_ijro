import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { officeToPdfAvailable } from "@/lib/files/to-pdf";
import { isUuid } from "@/lib/tasks/attachments";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { getTask } from "@/server/queries/tasks";
import { TaskAttachments } from "@/components/tasks/attachments-section";
import { MarkTaskViewed } from "@/components/tasks/mark-task-viewed";
import { MyResponseCard } from "@/components/tasks/my-response-card";
import { ShareTaskChatButton } from "@/components/tasks/share-task-chat-button";
import { TaskHeaderCard } from "@/components/tasks/task-header-card";
import { TaskStatusBadge } from "@/components/tasks/task-status-badge";
import { BackButton } from "@/components/ui/back-button";
import { PageHeader } from "@/components/ui-biib/PageHeader";

export const dynamic = "force-dynamic";

// Studiya tomonidagi vazifa sahifasi: faqat koʻrish va javob berish. Studiya faqat
// oʻzi ijrochi boʻlgan vazifani ocha oladi. Asosiy amal: «Javobim».
export default async function ContractorTaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { id } = await params;
  const data = isUuid(id) ? await getTask(id) : null;
  if (!data) notFound();

  const me = session.user;
  // Studiya faqat oʻziga tayinlangan vazifani koʻra oladi.
  const mine = data.assignees.find((a) => a.userId === me.id);
  if (!mine) notFound();
  const { task } = data;

  return (
    <div className="mx-auto max-w-3xl">
      {!mine.viewedAt && <MarkTaskViewed taskId={task.id} />}
      <PageHeader
        title={task.title}
        back={<BackButton fallbackHref="/contractor/tasks" />}
        status={<TaskStatusBadge status={task.status} />}
        actions={task.projectId ? <ShareTaskChatButton taskId={task.id} /> : undefined}
      />

      <div className="flex min-w-0 flex-col gap-8">
        <TaskHeaderCard
          task={task}
          creator={data.creator}
          project={data.project}
          stageName={data.stage?.name ?? null}
          projectHref={data.project && `/contractor/projects/${data.project.id}`}
        />

        {/* Topşiriq beruvçi biriktirgan hujjatlar: studiya köradi va yuklab oladi (qöşa olmaydi). */}
        {data.attachments.length > 0 && (
          <TaskAttachments
            taskId={task.id}
            items={data.attachments}
            canAdd={false}
            viewer={{ id: me.id, position: me.position, manager: false }}
            maxBytes={MAX_UPLOAD_BYTES}
          />
        )}

        <MyResponseCard
          convertsOffice={await officeToPdfAvailable()}
          taskId={task.id}
          myStatus={mine.status}
          responseText={mine.responseText}
          responseFileUrl={mine.responseFileUrl}
          responseFileName={mine.responseFileName}
          responseSubmittedAt={mine.responseSubmittedAt}
          taskClosed={task.status === "completed"}
        />
      </div>
    </div>
  );
}
