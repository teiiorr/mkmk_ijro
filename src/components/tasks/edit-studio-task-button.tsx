"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPencil } from "@tabler/icons-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { FormMessage } from "@/components/ui-biib/FormMessage";
import { Input } from "@/components/ui-biib/Input";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { Textarea } from "@/components/ui-biib/Textarea";
import { TASK_PRIORITIES, type TaskPriority } from "@/lib/permissions/tasks";
import { updateTask } from "@/server/actions/tasks";

type EditableTask = {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  /** Toşkent sanasi 'YYYY-MM-DD' yoki null. */
  deadlineDate: string | null;
  documentNumber: string | null;
  completed: boolean;
};

/** Studiya topşirig'ini tahrirlaş oynasi. Yopilgan topşiriqda faqat tavsif va hujjat raqami özgaradi. */
export function EditStudioTaskButton({ task }: { task: EditableTask }) {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [priority, setPriority] = useState(task.priority as TaskPriority);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const text = (name: string) => String(fd.get(name) ?? "").trim();
    start(async () => {
      try {
        const r = await updateTask({
          taskId: task.id,
          title: task.completed ? task.title : text("title"),
          description: text("description") || null,
          priority: task.completed ? (task.priority as TaskPriority) : priority,
          deadlineDate: task.completed ? task.deadlineDate : text("deadline") || null,
          documentNumber: text("documentNumber") || null,
        });
        if (!r.ok) {
          setError(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(t("staffX.taskEdit.saved"));
        setOpen(false);
        router.refresh();
      } catch {
        setError(t("common.error"));
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (next) {
          setPriority(task.priority as TaskPriority);
          setError(null);
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button icon={IconPencil} className="btn-compact" aria-label={t("staffX.taskEdit.edit")}>
          <span className="btn-text">{t("staffX.taskEdit.edit")}</span>
        </Button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("staffX.taskEdit.editTitle")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-w-0 flex-col gap-5">
          {task.completed ? (
            <p className="t-small text-[var(--ink-3)]">{t("staffX.taskEdit.completedOnlyDescription")}</p>
          ) : (
            <Field id="te-title" label={t("tasks.fields.title")} required>
              {(control) => <Input {...control} name="title" minLength={2} maxLength={500} defaultValue={task.title} autoComplete="off" />}
            </Field>
          )}
          <Field id="te-description" label={t("tasks.fields.description")}>
            {(control) => <Textarea {...control} name="description" rows={4} defaultValue={task.description ?? ""} />}
          </Field>
          {!task.completed && (
            <div className="grid grid-cols-1 gap-5 min-[400px]:grid-cols-2">
              <Field id="te-priority" label={t("tasks.fields.priority")}>
                {(control) => (
                  <NativeSelect {...control} value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                    {TASK_PRIORITIES.map((p) => (
                      <option key={p} value={p}>{t(`tasks.priority.${p}`)}</option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
              <Field id="te-deadline" label={t("tasks.fields.deadline")}>
                {(control) => <Input {...control} type="date" name="deadline" defaultValue={task.deadlineDate ?? ""} />}
              </Field>
            </div>
          )}
          <Field id="te-document" label={t("tasks.fields.documentNumber")}>
            {(control) => <Input {...control} name="documentNumber" maxLength={100} defaultValue={task.documentNumber ?? ""} autoComplete="off" />}
          </Field>
          <FormMessage id="te-error" tone="error">{error}</FormMessage>
          <DialogFooter>
            <Button variant="ghost" disabled={pending} onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
            <Button type="submit" loading={pending}>{t("common.save")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
