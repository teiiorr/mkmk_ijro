"use client";
import { useTranslations } from "next-intl";
import { IconFiles } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { AddFileButton } from "@/components/files/add-file-button";
import { FileList, type FileItem } from "@/components/files/file-list";

/** Studiya loyihasining fayllari: studiya özi qöşadi, qatorni bosib oçadi. */
export function StudioDocuments({ projectId, documents, suggestions, maxBytes }: { projectId: string; documents: FileItem[]; suggestions: string[]; maxBytes: number }) {
  const t = useTranslations();
  const folders = [...new Set([...suggestions, ...documents.map((d) => d.category?.trim())])].filter((f): f is string => !!f).sort((a, b) => a.localeCompare(b));
  return (
    <div className="flex flex-col gap-4">
      {documents.length === 0 ? <EmptyState compact icon={IconFiles} title={t("projects.stageDocs.empty")} /> : <FileList files={documents} />}
      <div className="flex justify-end">
        <AddFileButton endpoint="studio-docs" params={{ projectId }} folders={folders} maxBytes={maxBytes} />
      </div>
    </div>
  );
}
