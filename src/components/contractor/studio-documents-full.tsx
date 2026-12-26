"use client";
import { useTranslations } from "next-intl";
import { IconFiles } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { FileList, type FileItem } from "@/components/files/file-list";
import { Card } from "@/components/ui-biib/Card";
import { Section } from "@/components/ui-biib/Section";

/** Studiyaning hamma fayllari: loyihalar böyiça, ularning içida papkalar böyiça. */
export function StudioDocumentsFull({ documents }: { documents: (FileItem & { projectId: string; projectName: string })[] }) {
  const t = useTranslations();
  if (documents.length === 0) {
    return (
      <Card>
        <EmptyState icon={IconFiles} title={t("contractors.detail.docsEmpty")} />
      </Card>
    );
  }
  const projects = new Map<string, { name: string; files: FileItem[] }>();
  for (const d of documents) {
    const entry = projects.get(d.projectId) ?? { name: d.projectName, files: [] };
    entry.files.push(d);
    projects.set(d.projectId, entry);
  }
  return (
    <div className="flex flex-col gap-8">
      {[...projects].map(([id, { name, files }]) => (
        <Section key={id} title={name} meta={files.length}>
          <Card>
            <FileList files={files} />
          </Card>
        </Section>
      ))}
    </div>
  );
}
