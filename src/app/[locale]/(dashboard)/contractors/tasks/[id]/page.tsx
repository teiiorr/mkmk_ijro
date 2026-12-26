import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isOwner } from "@/lib/permissions/owner";
import { toTashkentIso } from "@/lib/tasks/task-edit";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { canManageStudioTask, canViewTask } from "@/server/queries/task-access";
import { getTask } from "@/server/queries/tasks";
import { TaskAttachments } from "@/components/tasks/attachments-section";
import { EditStudioTaskButton } from "@/components/tasks/edit-studio-task-button";
import { StudioAnswerCard } from "@/components/tasks/studio-answer-card";
import { TaskActionsMenu } from "@/components/tasks/task-actions-menu";
import { TaskHeaderCard } from "@/components/tasks/task-header-card";
import { TaskStatusBadge } from "@/components/tasks/task-status-badge";
import { BackButton } from "@/components/ui/back-button";
import { PageHeader } from "@/components/ui-biib/PageHeader";

// Xodim tomonidagi studiya topşiriği: nima berilgan, qanday hujjatlar biriktirilgan va studiya
// nima javob qilgan. Boşqaruvçi şu yerda tahrirlaydi, javobni qabul qiladi yoki qaytaradi.
export default async function StudioTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { id } = await params;
  const me = { id: session.user.id, email: session.user.email ?? "", position: session.user.position };
  if (!(await canViewTask(me, id))) notFound();
  const data = await getTask(id);
  if (!data) notFound();

  const { task, project } = data;
  const canManage = await canManageStudioTask(me, task);
  const studioHref = project?.companyId ? `/contractors/${project.companyId}?tab=tasks` : "/contractors";

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={task.title}
        back={<BackButton fallbackHref={studioHref} />}
        status={<TaskStatusBadge status={task.status} />}
        actions={
          <>
            <TaskActionsMenu taskId={task.id} title={task.title} canShare={canManage && !!task.projectId} canDelete={isOwner(me.email)} backHref={studioHref} />
            {canManage && (
              <EditStudioTaskButton
                task={{
                  id: task.id,
                  title: task.title,
                  description: task.description,
                  priority: task.priority,
                  deadlineDate: task.deadline ? toTashkentIso(task.deadline) : null,
                  documentNumber: task.documentNumber,
                  completed: task.status === "completed",
                }}
              />
            )}
          </>
        }
      />

      <div className="flex min-w-0 flex-col gap-8">
        <TaskHeaderCard task={task} creator={data.creator} project={project} stageName={data.stage?.name ?? null} projectHref={project && `/projects/${project.id}`} />
        {data.assignees.map((a) => (
          <StudioAnswerCard key={a.userId} taskId={task.id} answer={a} canReview={canManage && task.status !== "completed"} />
        ))}
        <TaskAttachments
          taskId={task.id}
          items={data.attachments}
          canAdd={canManage}
          viewer={{ id: me.id, position: me.position, manager: canManage }}
          maxBytes={MAX_UPLOAD_BYTES}
        />
      </div>
    </div>
  );
}
