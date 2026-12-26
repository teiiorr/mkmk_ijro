import { getLocale, getTranslations } from "next-intl/server";
import { IconCalendarDue, IconCalendarEvent, IconFileText, IconFlag, IconHash, IconListCheck, IconMovie, IconUser } from "@tabler/icons-react";
import { InfoRow } from "@/components/projects/info-row";
import { Card } from "@/components/ui-biib/Card";
import { Section } from "@/components/ui-biib/Section";
import { deadlineRelative, formatDate } from "@/lib/dates";
import { shortName } from "@/lib/names";

type Props = {
  task: {
    description: string | null;
    status: string;
    priority: string;
    deadline: Date | null;
    createdAt: Date;
    registrationNumber: string | null;
    documentNumber: string | null;
    taskType: string | null;
  };
  creator: { fullName: string; position: string } | null;
  project: { id: string; name: string } | null;
  stageName: string | null;
  /** Loyiha nomi havola bölsin: xodim uçun loyiha sahifasi, studiya uçun öz kabineti. */
  projectHref: string | null;
};

/** Topşiriq haqida: nima qiliş kerak, muddati, loyihasi va kim bergani. */
export async function TaskHeaderCard({ task, creator, project, stageName, projectHref }: Props) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);

  // Javob topşirilgan bölsa studiya öz işini qilgan: "Kechikdi" deyilmaydi.
  const closed = ["completed", "rejected", "under_review"].includes(task.status);
  const rel = deadlineRelative(task.deadline, { completed: closed }, locale);
  const due = task.deadline ? formatDate(task.deadline, locale) : null;
  const urgent = task.priority === "urgent" || task.priority === "high";

  return (
    <>
      {task.description && (
        <Section title={t("tasks.fields.description")}>
          <Card>
            <p className="whitespace-pre-wrap text-pretty text-[var(--ink)] [overflow-wrap:anywhere]">{task.description}</p>
          </Card>
        </Section>
      )}
      <Card bare className="overflow-hidden px-4 sm:px-5">
        <ul className="split-list">
          {due && (
            <InfoRow
              icon={IconCalendarDue}
              label={t("tasks.fields.deadline")}
              value={due}
              aside={!closed && rel.text !== due && <span className={rel.tone === "overdue" ? "font-medium text-[var(--danger)]" : "text-[var(--ink-2)]"}>{rel.text}</span>}
            />
          )}
          {project && <InfoRow icon={IconMovie} label={t("common.project")} value={project.name} href={projectHref ?? undefined} still />}
          {stageName && <InfoRow icon={IconListCheck} label={t("tasks.studioTask.stage")} value={stageName} />}
          {creator && <InfoRow icon={IconUser} label={t("tasks.fields.creator")} value={`${shortName(creator.fullName)}, ${t(`positions.${creator.position}` as "positions.direktor")}`} />}
          <InfoRow icon={IconCalendarEvent} label={t("tasks.fields.createdAt")} value={formatDate(task.createdAt, locale)} />
          {urgent && <InfoRow icon={IconFlag} label={t("tasks.fields.priority")} value={t(`tasks.priority.${task.priority}` as "tasks.priority.low")} />}
          {task.taskType && <InfoRow icon={IconListCheck} label={t("tasks.fields.taskType")} value={task.taskType} />}
          {task.documentNumber && <InfoRow icon={IconFileText} label={t("tasks.fields.documentNumber")} value={task.documentNumber} />}
          {task.registrationNumber && <InfoRow icon={IconHash} label={t("common.registrationLabel")} value={task.registrationNumber} />}
        </ul>
      </Card>
    </>
  );
}
