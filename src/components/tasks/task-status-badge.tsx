import { useTranslations } from "next-intl";
import { Status, type StatusTone } from "@/components/ui-biib/Status";

// Topshiriq holati → xotirjam BIIB holat belgisi (kapsula/signal-flag emas).
const STATUS_TONE: Record<string, StatusTone> = {
  todo: "neutral",
  in_progress: "info",
  under_review: "warning",
  completed: "success",
  rejected: "danger",
};

export function TaskStatusBadge({ status }: { status: string }) {
  const t = useTranslations();
  const tone = STATUS_TONE[status] ?? "neutral";
  return (
    <Status tone={tone}>
      {t(`tasks.status.${status}` as `tasks.status.todo`)}
    </Status>
  );
}
