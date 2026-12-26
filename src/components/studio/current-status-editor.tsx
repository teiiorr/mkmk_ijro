"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPencil } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Field } from "@/components/ui-biib/Field";
import { Section } from "@/components/ui-biib/Section";
import { Textarea } from "@/components/ui-biib/Textarea";
import { timeAgo } from "@/lib/dates";
import { processLines } from "@/lib/projects/process";
import { cn } from "@/lib/utils";
import { updateProjectCurrentStatus } from "@/server/actions/studio";

export type LastStatusUpdate = { byName: string | null; at: Date | string; byStudio: boolean } | null;

/**
 * "Jarayon": loyiha bilan nima bölgani qadamma-qadam, oxirgisi (hozirgi holat) ajralib turadi.
 * Xodim ham, studiya ham yozadi; matn projects.current_status da, har bir qatori bitta qadam.
 */
export function CurrentStatusEditor({
  projectId,
  text,
  lastUpdate,
  canEdit,
}: {
  projectId: string;
  text: string | null;
  lastUpdate?: LastStatusUpdate;
  canEdit: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(text ?? "");
  const [pending, start] = useTransition();
  const steps = processLines(text);

  function save(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      try {
        const r = await updateProjectCurrentStatus({ projectId, text: value });
        if (!r.ok) {
          toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found"));
          return;
        }
        toast.success(t("studio.currentStatus.saved"));
        setEditing(false);
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <Section
      title={t("studio.currentStatus.title")}
      action={
        canEdit &&
        !editing && (
          <Button
            variant="glass"
            size="40"
            icon={IconPencil}
            onClick={() => {
              setValue(text ?? "");
              setEditing(true);
            }}
          >
            {t("studio.currentStatus.edit")}
          </Button>
        )
      }
    >
      <Card>
        {editing ? (
          <form onSubmit={save} className="flex flex-col gap-4">
            <Field id={`process-${projectId}`} label={t("studio.currentStatus.title")} hint={t("studio.currentStatus.hint")}>
              {(control) => <Textarea {...control} value={value} onChange={(e) => setValue(e.target.value)} rows={8} maxLength={5000} placeholder={t("studio.currentStatus.placeholder")} />}
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditing(false)} disabled={pending}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" loading={pending}>
                {t("common.save")}
              </Button>
            </div>
          </form>
        ) : steps.length > 0 ? (
          <ol className="stagger flex flex-col">
            {steps.map((step, i) => {
              const last = i === steps.length - 1;
              return (
                <li key={i} className="grid grid-cols-[1rem_minmax(0,1fr)] gap-x-3">
                  <span aria-hidden className="flex flex-col items-center">
                    <span className={cn("mt-2 size-2.5 shrink-0 rounded-full", last ? "bg-[var(--success)]" : "bg-[var(--line-strong)]")} />
                    {!last && <span className="w-px flex-1 bg-[var(--line-strong)]" />}
                  </span>
                  <p className={cn("text-pretty break-words", last ? "font-medium text-[var(--ink)]" : "pb-4 text-[var(--ink-2)]")}>{step}</p>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="text-[var(--ink-2)]">{t("studio.currentStatus.empty")}</p>
        )}

        {!editing && lastUpdate && (
          <p className="t-small mt-4 border-t border-[var(--line)] pt-3 text-[var(--ink-3)]">
            {lastUpdate.byStudio && `${t("studio.currentStatus.byStudio")}: `}
            {t("studio.currentStatus.updatedBy", { name: lastUpdate.byName ?? t("common.notSpecified"), time: timeAgo(lastUpdate.at, locale) })}
          </p>
        )}
      </Card>
    </Section>
  );
}
