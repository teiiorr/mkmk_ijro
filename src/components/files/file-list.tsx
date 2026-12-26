"use client";
import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconFolder } from "@tabler/icons-react";
import { FileKindIcon } from "@/components/files/file-kind-icon";
import { Line } from "@/components/ui-biib/Line";
import { RowText } from "@/components/ui-biib/Rows";
import { formatDate } from "@/lib/dates";
import { humanSize } from "@/lib/files/file-kind";

export type FileItem = {
  id: string;
  fileUrl: string;
  fileName: string;
  fileSize: number | null;
  category?: string | null;
  uploadedAt: Date | string;
  uploaderName?: string | null;
};

/**
 * Fayl qatori: bosilsa fayl oçiladi. `children`: öng çetdagi amal tugmasi. `fileName`: nom fayl nomidan farq qilsa, belgi
 * şundan olinadi. `newTab={false}`: brauzer oça olmaydigan fayl, bosilsa yuklab olinadi.
 */
export function FileRow({
  href,
  name,
  fileName = name,
  sub,
  thumbUrl,
  newTab = true,
  children,
}: {
  href: string;
  name: string;
  fileName?: string;
  sub?: string;
  thumbUrl?: string | null;
  newTab?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-1">
      <a href={href} data-file-name={fileName} {...(newTab && { target: "_blank", rel: "noopener noreferrer" })} className="pressable flex min-h-[4.25rem] min-w-0 flex-1 items-center gap-3 py-2.5">
        <FileKindIcon fileName={fileName} thumbUrl={thumbUrl} className="size-11" />
        <RowText title={name} sub={sub} />
      </a>
      {children}
    </li>
  );
}

/** Fayllar papkalar böyiça: avval nomli papkalar, oxirida papkasizlari. */
export function FileList({ files, action }: { files: FileItem[]; action?: (file: FileItem) => ReactNode }) {
  const t = useTranslations();
  const locale = useLocale();
  const folders = new Map<string, FileItem[]>();
  for (const file of files) {
    const key = (file.category ?? "").trim();
    folders.set(key, [...(folders.get(key) ?? []), file]);
  }
  const groups = [...folders].sort(([a], [b]) => Number(!a) - Number(!b) || a.localeCompare(b));

  return (
    <div className="flex flex-col gap-4">
      {groups.map(([folder, list]) => (
        <section key={folder}>
          {(groups.length > 1 || folder) && (
            <h3 className="flex items-center gap-2 text-[var(--ink-3)]">
              <IconFolder aria-hidden className="size-5 shrink-0 text-[var(--accent-text)]" stroke={1.75} />
              <Line className="font-medium text-[var(--ink)]">{folder || t("projects.stageDocs.noFolder")}</Line>
              <span className="tabular-nums">{list.length}</span>
            </h3>
          )}
          <ul className="divide-y divide-[var(--line)]">
            {list.map((file) => (
              <FileRow
                key={file.id}
                href={file.fileUrl}
                name={file.fileName}
                sub={[humanSize(file.fileSize), formatDate(file.uploadedAt as Date, locale), file.uploaderName].filter(Boolean).join(", ")}
              >
                {action?.(file)}
              </FileRow>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
