"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconFiles, IconFolder, IconTrash } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { AddFileButton } from "@/components/files/add-file-button";
import { FileList, type FileItem } from "@/components/files/file-list";
import { FileMenu } from "@/components/files/file-menu";
import { FolderField } from "@/components/files/folder-field";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui-biib/Button";
import { removeStageDocument, setStageDocumentCategory } from "@/server/actions/stages";

/** Bosqiç hujjatlari: qatorni bosgan odam faylni oçadi. Muharrir qöşadi, papkasini özgartiradi, öçiradi. */
export function StageDocuments({
  stageId,
  documents,
  canManage,
  suggestions,
  maxBytes,
}: {
  stageId: string;
  documents: FileItem[];
  canManage: boolean;
  suggestions: string[];
  maxBytes: number;
}) {
  const t = useTranslations();
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [moving, setMoving] = useState<FileItem | null>(null);
  const [folder, setFolder] = useState("");
  const folders = [...new Set([...suggestions, ...documents.map((d) => d.category?.trim())])].filter((f): f is string => !!f).sort((a, b) => a.localeCompare(b));

  const run = (action: () => Promise<unknown>, message: string) =>
    start(async () => {
      try {
        await action();
        toast.success(message);
        setMoving(null);
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });

  async function remove(file: FileItem) {
    const yes = await confirm({ title: t("projects.stageDocs.deleteConfirm", { name: file.fileName }), confirmLabel: t("common.delete"), tone: "danger" });
    if (yes) run(() => removeStageDocument(file.id), t("projects.stageDocs.deleted"));
  }

  return (
    <div className="flex flex-col gap-4">
      {documents.length === 0 ? (
        <EmptyState compact icon={IconFiles} title={t("projects.stageDocs.empty")} />
      ) : (
        <FileList
          files={documents}
          action={
            canManage
              ? (file) => (
                  <FileMenu
                    name={file.fileName}
                    downloadHref={file.fileUrl}
                    busy={pending}
                    items={[
                      {
                        label: t("projects.stageDocs.move"),
                        icon: IconFolder,
                        onSelect: () => {
                          setFolder(file.category?.trim() ?? "");
                          setMoving(file);
                        },
                      },
                      { label: t("common.delete"), icon: IconTrash, danger: true, onSelect: () => void remove(file) },
                    ]}
                  />
                )
              : undefined
          }
        />
      )}

      {canManage && (
        <div className="flex justify-end">
          <AddFileButton endpoint="stage-docs" params={{ stageId }} folders={folders} maxBytes={maxBytes} />
        </div>
      )}

      <Dialog open={moving !== null} onOpenChange={(open) => !open && setMoving(null)}>
        <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{t("projects.stageDocs.move")}</DialogTitle>
          </DialogHeader>
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (moving) run(() => setStageDocumentCategory(moving.id, folder.trim() || null), t("projects.stageDocs.moved"));
            }}
          >
            <FolderField key={moving?.id} id="move-folder" folders={folders} value={folder} onChange={setFolder} />
            <DialogFooter>
              <Button variant="ghost" onClick={() => setMoving(null)} disabled={pending}>{t("common.cancel")}</Button>
              <Button type="submit" loading={pending}>{t("common.save")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
