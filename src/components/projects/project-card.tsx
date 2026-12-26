import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { IconCalendarDue, IconCash, IconMovie } from "@tabler/icons-react";
import { SmoothImage } from "@/components/ui/smooth-image";
import { Status } from "@/components/ui-biib/Status";
import { formatDate } from "@/lib/dates";
import { moneyText } from "@/lib/money-text";
import type { DerivedStatus } from "@/lib/projects/progress";
import { PROJECT_STATUS_TONE } from "@/lib/projects/status-tone";
import { Line } from "@/components/ui-biib/Line";

export type ProjectCardData = {
  id: string;
  name: string;
  posterUrl: string | null;
  /** Nom ostidagi qator: rejissyor (studiya kabinetida hozirgi bosqiç). */
  directors: string | null;
  /** `null`: studiya yöq; berilmasa qator boş qoladi. */
  studios?: string | null;
  derived: DerivedStatus;
  atRisk: boolean;
  deadline: string | null;
  progressPercentage: number;
  /** Berilmasa pul körsatilmaydi (huquqi yöq yoki studiya kabineti). */
  needed?: number | null;
  currency?: string;
};

/** Röyxatdagi loyiha: nomi, rejissyori, studiyasi, puli va muddati. Hamma kartoçkada joylaşuv bir xil. */
export function ProjectCard({ project: p, href }: { project: ProjectCardData; href: string }) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <Link
      href={href}
      className="pressable card-link flex h-full flex-col gap-2.5 rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-4"
    >
      <span className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[var(--radius-control)] bg-[var(--surface-2)] text-[var(--accent-text)]">
          {p.posterUrl ? <SmoothImage src={p.posterUrl} alt="" className="size-full object-cover object-top" /> : <IconMovie aria-hidden className="size-6" stroke={1.75} />}
        </span>
        <span className="min-w-0 flex-1">
          <Line still className="text-[1.0625rem] font-semibold text-[var(--ink)]">{p.name}</Line>
          {p.directors && <Line className="mt-0.5 text-[var(--ink-2)]">{p.directors}</Line>}
        </span>
      </span>
      <span className="flex items-center justify-between gap-3">
        <Line className="t-small text-[var(--ink-3)]">{p.studios === null ? t("projects.contractor.none") : p.studios}</Line>
        <Status tone={PROJECT_STATUS_TONE[p.derived]} className="shrink-0">
          {t(`projects.derivedStatus.${p.derived}` as "projects.derivedStatus.in_progress")}
        </Status>
      </span>
      <span className="mt-auto flex items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
        <span className="flex min-w-0 flex-1 items-center gap-1.5 font-medium tabular-nums text-[var(--ink)]">
          {p.needed === undefined ? (
            <Line>{`${t("projects.fields.progress")}: ${p.progressPercentage}%`}</Line>
          ) : (
            <>
              <IconCash aria-label={t("projects.money.title")} className="size-[18px] shrink-0 text-[var(--accent-text)]" stroke={1.75} />
              <Line>{p.needed === null ? t("common.notSpecified") : moneyText(t, p.needed, p.currency)}</Line>
            </>
          )}
        </span>
        {p.deadline && (
          <span className={`flex shrink-0 items-center gap-1.5 font-medium tabular-nums ${p.atRisk ? "text-[var(--danger)]" : "text-[var(--ink)]"}`}>
            <IconCalendarDue aria-label={t(p.atRisk ? "projects.atRisk" : "projects.fields.deadline")} className="size-[18px]" stroke={1.75} />
            {formatDate(p.deadline, locale)}
          </span>
        )}
      </span>
    </Link>
  );
}
