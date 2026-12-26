"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconArrowRight, IconChevronDown, IconFolderOff, IconMovie } from "@tabler/icons-react";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/empty-state";
import { StageDocuments } from "@/components/projects/stage-documents";
import { StageReviewBar } from "@/components/projects/stage-review-bar";
import { Card } from "@/components/ui-biib/Card";
import { IconTile, RowText } from "@/components/ui-biib/Rows";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { SmoothImage } from "@/components/ui/smooth-image";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { NewStudioTaskDialog } from "./new-studio-task-dialog";
import { StageRequirements } from "./stage-requirements-editor";

type Doc = { id: string; fileUrl: string; fileName: string; fileSize: number | null; category: string | null; uploadedAt: Date | string; uploaderName: string | null };
type ActiveStage = {
  id: string; name: string; orderIndex: number;
  reviewStatus: string; reviewNote: string | null; reviewedAt: Date | string | null;
  submittedAt: Date | string | null; requirements: string | null; plannedDeadline: string | null;
  submittedByName: string | null;
};
export type ReviewProject = {
  id: string; name: string; status: string; progressPercentage: number | null;
  deadline: string | Date | null; posterUrl: string | null; curatorName: string | null;
  totalStages: number; activeStage: ActiveStage | null; docs: Doc[]; suggestions: string[];
  stages: { id: string; name: string; orderIndex: number; status: string }[];
  turn: "studio" | "org" | "nobody";
};

/** Studiya loyihalari: qaysi bosqiçda va navbat kimda. Bosilsa, şu bosqiçning işi şu yerning özida oçiladi. */
export function StudioProjectsList({
  projects,
  isEditor,
  autoExpandProjectId,
  maxBytes,
}: {
  projects: ReviewProject[];
  isEditor: boolean;
  autoExpandProjectId?: string;
  maxBytes: number;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [open, setOpen] = useState<string | null>(autoExpandProjectId ?? null);

  if (projects.length === 0) {
    return (
      <Card>
        <EmptyState icon={IconFolderOff} title={t("contractors.detail.noProjects")} />
      </Card>
    );
  }

  // Avval sizni kutayotganlari.
  const sorted = [...projects].sort((a, b) => Number(b.turn === "org") - Number(a.turn === "org"));

  return (
    <Card>
      <ul className="-my-2 divide-y divide-[var(--line)]">
        {sorted.map((p) => {
          const isOpen = open === p.id;
          const stage = p.activeStage;
          const done = p.status === "completed" || !stage;
          const tone: StatusTone = p.turn === "org" ? "warning" : done ? "success" : "neutral";
          const label = p.turn === "org" ? t("review.turn.orgStaff") : done ? t("review.status.accepted") : t("review.turn.studioStaff");
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : p.id)}
                className="-mx-5 flex min-h-[4.25rem] w-[calc(100%+2.5rem)] items-center gap-3 px-5 py-2.5 text-left transition-colors active:bg-[var(--glass)] sm:-mx-6 sm:w-[calc(100%+3rem)] sm:px-6 [@media(hover:hover)]:hover:bg-[var(--glass)]"
              >
                {p.posterUrl ? (
                  <span className="relative size-11 shrink-0 overflow-hidden rounded-[var(--radius-control)] bg-[var(--surface-2)]">
                    <SmoothImage src={p.posterUrl} alt="" className="size-full object-cover object-[center_25%]" />
                  </span>
                ) : (
                  <IconTile icon={IconMovie} />
                )}
                <RowText
                  title={p.name}
                  sub={stage ? `${stage.orderIndex + 1}/${p.totalStages}, ${stage.name}` : `${p.progressPercentage ?? 0}%`}
                  status={<Status tone={tone}>{label}</Status>}
                />
                <IconChevronDown className={cn("size-5 shrink-0 text-[var(--ink-3)] transition-transform", isOpen && "rotate-180")} aria-hidden />
              </button>

              {isOpen && (
                <div className="rise-in flex flex-col gap-6 pb-5 pt-2">
                  {stage && (
                    <>
                      {stage.reviewStatus === "changes_requested" && stage.reviewNote && (
                        <div>
                          <h3 className="font-semibold text-[var(--danger)]">{t("review.changesRequestedTitle")}</h3>
                          <p className="whitespace-pre-wrap text-[var(--ink-2)] [overflow-wrap:anywhere]">{stage.reviewNote}</p>
                        </div>
                      )}
                      {(isEditor || stage.requirements) && <StageRequirements stageId={stage.id} initial={stage.requirements} canEdit={isEditor} />}
                      <div>
                        <h3 className="mb-2 font-semibold text-[var(--ink)]">{t("projects.stageDocs.title")}</h3>
                        <StageDocuments stageId={stage.id} documents={p.docs} canManage={isEditor} suggestions={p.suggestions} maxBytes={maxBytes} />
                      </div>
                      {stage.submittedAt && p.turn === "org" && (
                        <p className="text-[var(--ink-3)]">{`${t("review.submittedWait")}: ${formatDate(stage.submittedAt, locale)}`}</p>
                      )}
                      {isEditor && <StageReviewBar stageId={stage.id} reviewStatus={stage.reviewStatus} />}
                    </>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
                    <Link href={`/projects/${p.id}`} className="link inline-flex min-h-11 items-center gap-1.5">
                      {t("contractors.detail.goToProject")}
                      <IconArrowRight className="size-[18px]" aria-hidden />
                    </Link>
                    {isEditor && <NewStudioTaskDialog projectId={p.id} stages={p.stages} defaultStageId={stage?.id ?? null} maxBytes={maxBytes} />}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
