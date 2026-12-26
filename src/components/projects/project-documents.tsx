"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconFiles, IconTrash } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { AddFileButton } from "@/components/files/add-file-button";
import { FileList, type FileItem } from "@/components/files/file-list";
import { FileMenu } from "@/components/files/file-menu";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { removeProjectDocument } from "@/server/actions/projects";

const KINDS = { tahlil: "tahlilTitle", xalqaro_tajriba: "xalqaroTitle" } as const;
type Kind = keyof typeof KINDS;

/** Loyihaning umumiy hujjatlari, turi böyiça: tahlil va xalqaro tajriba. */
export function ProjectDocuments({
  projectId,
  documents,
  canAdd,
  canDelete,
  maxBytes,
}: {
  projectId: string;
  documents: (Omit<FileItem, "category"> & { kind: Kind })[];
  canAdd: boolean;
  canDelete: boolean;
  maxBytes: number;
}) {
  const t = useTranslations();
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const title = (kind: Kind) => t(`projects.projectDocs.${KINDS[kind]}`);

  async function remove(file: FileItem) {
    if (!(await confirm({ title: t("projects.stageDocs.deleteConfirm", { name: file.fileName }), confirmLabel: t("common.delete"), tone: "danger" }))) return;
    start(async () => {
      try {
        await removeProjectDocument(file.id);
        toast.success(t("projects.stageDocs.deleted"));
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {documents.length === 0 ? (
        <EmptyState compact icon={IconFiles} title={t("projects.stageDocs.empty")} />
      ) : (
        <FileList
          files={documents.map(({ kind, ...file }) => ({ ...file, category: title(kind) }))}
          action={
            canDelete
              ? (file) => <FileMenu name={file.fileName} downloadHref={file.fileUrl} busy={pending} items={[{ label: t("common.delete"), icon: IconTrash, danger: true, onSelect: () => void remove(file) }]} />
              : undefined
          }
        />
      )}
      {canAdd && (
        <div className="flex justify-end">
          <AddFileButton endpoint="project-docs" params={{ projectId }} kinds={(Object.keys(KINDS) as Kind[]).map((value) => ({ value, label: title(value) }))} maxBytes={maxBytes} />
        </div>
      )}
    </div>
  );
}
