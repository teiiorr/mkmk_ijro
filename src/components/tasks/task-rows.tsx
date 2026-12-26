"use client";
import { useLocale, useTranslations } from "next-intl";
import { IconChecklist, IconInbox } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { IconTile, Rows, Row, RowText } from "@/components/ui-biib/Rows";
import { Status } from "@/components/ui-biib/Status";
import { formatShortDate } from "@/lib/dates";
import { CONTROL_TONE, taskControlState } from "@/lib/tasks/control-state";

export type TaskRowItem = {
  id: string;
  title: string;
  status: string;
  deadline: Date | string | null;
  projectName: string | null;
  /** Biriktirilgan hujjatlar soni (qoğoz qisqiç belgisi). */
  attachmentCount: number;
  /** Studiya topşiriqni oçganmi: "Koʻrilmagan" belgisi. */
  seen: boolean;
};

/** Studiya topşiriqlari röyxati: nomi, loyihasi, muddati va bitta holat belgisi. */
export function TaskRows({ tasks, hrefBase }: { tasks: TaskRowItem[]; hrefBase: string }) {
  const t = useTranslations();
  const locale = useLocale();
  if (tasks.length === 0) return <EmptyState icon={IconInbox} title={t("tasks.emptyList")} />;

  return (
    <Rows>
      {tasks.map((row) => {
        const state = taskControlState(row);
        const about = [
          row.deadline && formatShortDate(row.deadline, locale),
          row.projectName,
          row.attachmentCount > 0 && t("tasks.attachments.count", { count: row.attachmentCount }),
        ].filter(Boolean).join(", ");
        return (
          <Row key={row.id} href={`${hrefBase}/${row.id}`}>
            <IconTile icon={IconChecklist} />
            <RowText title={row.title} sub={about} status={<Status tone={CONTROL_TONE[state]}>{t(`tasks.state.${state}`)}</Status>} />
          </Row>
        );
      })}
    </Rows>
  );
}
