"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { IconClipboardPlus } from "@tabler/icons-react";
import { AttachmentDropzone, QueuedFileList, useAttachmentQueue } from "@/components/tasks/attachment-queue";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { Disclosure } from "@/components/ui-biib/Disclosure";
import { Field } from "@/components/ui-biib/Field";
import { FormMessage } from "@/components/ui-biib/FormMessage";
import { Input } from "@/components/ui-biib/Input";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { Textarea } from "@/components/ui-biib/Textarea";
import { TASK_TYPE_SEEDS } from "@/lib/tasks/task-types";
import { createStudioTask } from "@/server/actions/tasks";

type Stage = { id: string; name: string; orderIndex: number; status: string };
const PRIORITIES = ["low", "medium", "high", "urgent"] as const;

/** Loyiha studiyasiga vazifa beriş. Ijroçi tanlanmaydi. Kam kerak maydonlar «Qoʻşimça maʼlumot» ostida. */
export function NewStudioTaskDialog({
  projectId,
  stages,
  defaultStageId,
  maxBytes,
}: {
  projectId: string;
  stages: Stage[];
  defaultStageId?: string | null;
  maxBytes: number;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const files = useAttachmentQueue({ maxBytes });
  const busy = files.busy || pending;
  const firstStage = defaultStageId ?? stages.find((s) => s.status === "active")?.id ?? stages[0]?.id ?? "";

  // Yuklaş davomida oyna yopilmaydi; yopilganda tanlangan fayllar unutiladi.
  function change(next: boolean) {
    if (!next && busy) return;
    if (!next) { files.reset(); setError(null); }
    setOpen(next);
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const text = (key: string) => String(fd.get(key) ?? "").trim() || null;
    const title = text("title") ?? "";
    const deadline = text("deadline");
    if (title.length < 2) { setError(t("tasks.studioTask.titleRequired")); return; }
    start(async () => {
      try {
        const res = await createStudioTask({
          projectId,
          stageId: text("stageId"),
          title,
          description: text("description"),
          priority: (text("priority") ?? "medium") as (typeof PRIORITIES)[number],
          deadline: deadline ? new Date(deadline).toISOString() : null,
          documentNumber: text("documentNumber"),
          taskType: text("taskType"),
        });
        if (!res.ok) {
          setError(t(`common.actionErrors.${res.error}` as "common.actionErrors.not_found"));
          return;
        }
        if (files.items.length > 0) {
          const r = await files.uploadAll(res.id);
          if (r.failed > 0) toast.error(t("tasks.attachments.someFailed", { count: r.failed }));
        }
        toast.success(t("tasks.studioTask.created"));
        files.reset();
        setOpen(false);
        router.refresh();
      } catch {
        setError(t("common.error"));
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button variant="glass" icon={IconClipboardPlus}>{t("tasks.studioTask.new")}</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("tasks.studioTask.dialogTitle")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-w-0 flex-col gap-5">
          <Field id="st-title" label={t("tasks.fields.title")} required>
            {(control) => <Input {...control} name="title" minLength={2} maxLength={500} autoComplete="off" />}
          </Field>
          <Field id="st-desc" label={t("tasks.fields.description")}>
            {(control) => <Textarea {...control} name="description" rows={3} />}
          </Field>
          <Field id="st-deadline" label={t("tasks.fields.deadline")}>
            {(control) => <Input {...control} name="deadline" type="date" />}
          </Field>
          <Field id="st-files" label={t("tasks.attachments.title")}>
            {(control) => (
              <>
                <QueuedFileList items={files.items} onRemove={busy ? undefined : files.remove} />
                <AttachmentDropzone id={control.id} onFiles={files.add} maxBytes={maxBytes} disabled={busy} compact={files.items.length > 0} />
              </>
            )}
          </Field>
          <Disclosure title={t("common.moreInfo")}>
            <div className="flex flex-col gap-5">
              {stages.length > 0 && (
                <Field id="st-stage" label={t("tasks.studioTask.stage")}>
                  {(control) => (
                    <NativeSelect {...control} name="stageId" defaultValue={firstStage}>
                      {stages.map((s) => (
                        <option key={s.id} value={s.id}>{`${s.orderIndex + 1}. ${s.name}`}</option>
                      ))}
                    </NativeSelect>
                  )}
                </Field>
              )}
              <Field id="st-priority" label={t("tasks.fields.priority")}>
                {(control) => (
                  <NativeSelect {...control} name="priority" defaultValue="medium">
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{t(`tasks.priority.${p}` as "tasks.priority.low")}</option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
              <Field id="st-type" label={t("tasks.fields.taskType")}>
                {(control) => (
                  <>
                    <Input {...control} name="taskType" list="st-type-list" maxLength={100} autoComplete="off" placeholder={t("tasks.fields.taskTypePlaceholder")} />
                    <datalist id="st-type-list">
                      {TASK_TYPE_SEEDS.map((v) => <option key={v} value={v} />)}
                    </datalist>
                  </>
                )}
              </Field>
              <Field id="st-docnum" label={t("tasks.fields.documentNumber")}>
                {(control) => <Input {...control} name="documentNumber" maxLength={100} autoComplete="off" placeholder={t("tasks.fields.documentNumberPlaceholder")} />}
              </Field>
            </div>
          </Disclosure>
          <FormMessage id="st-error" tone="error">{error}</FormMessage>
          <DialogFooter>
            <Button variant="ghost" onClick={() => change(false)} disabled={busy}>{t("common.cancel")}</Button>
            <Button type="submit" loading={busy}>
              {files.busy ? t("tasks.attachments.uploadingCount", { done: files.done, total: files.items.length }) : t("common.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
