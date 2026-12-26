"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  IconFileTypePdf as PdfIcon,
  IconFileTypeDocx as WordIcon,
  IconPhoto as PhotoIcon,
  IconFileText as FileIcon,
  IconDownload as Download,
  IconExternalLink as ExternalLink,
  IconPlus as Plus,
  IconX as X,
} from "@tabler/icons-react";
import { Status } from "@/components/ui-biib/Status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { SmetaDocKind, SmetaManifestFile } from "@/lib/smeta-docs/manifest";

/** Manifest fayli yoki arxivga qöşilgan fayl (`dbId` bor bölsa — öçiriş mumkin). */
export type SmetaDocFile = SmetaManifestFile & { dbId?: string };

// Fayl manzili: har bir segment xavfsiz kodlanadi (nom query orqali — asl koʻrinishda yuklab olish uchun).
export const smetaFileUrl = (f: SmetaDocFile) => `/api/smeta-docs/${f.id.split("/").map(encodeURIComponent).join("/")}`;
const dlUrl = (f: SmetaDocFile) => `${smetaFileUrl(f)}?dl=1&name=${encodeURIComponent(f.name)}`;

export function humanSize(b: number): string {
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
}

const KIND_ICON: Record<SmetaDocKind, React.ComponentType<{ className?: string }>> = {
  pdf: PdfIcon, word: WordIcon, image: PhotoIcon, other: FileIcon,
};
const KIND_TONE: Record<SmetaDocKind, string> = {
  pdf: "text-[var(--danger)]", word: "text-[var(--info)]", image: "text-[var(--success)]", other: "text-[var(--ink-3)]",
};

export function SmetaDocRow({
  file,
  onOpenWord,
  onRemove,
  disabled,
}: {
  file: SmetaDocFile;
  onOpenWord: (f: SmetaDocFile) => void;
  /** Faqat arxivga qöşilgan fayllar va yuritadiganlar uçun. */
  onRemove?: (f: SmetaDocFile) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("kengash.smetaDocs");
  const Icon = KIND_ICON[file.kind];
  return (
    // Telefonda: nom va öçiriş ✕ yuqori qatorda, tugmalar pastda; kompyuterda hammasi bir qatorda.
    <li className="flex flex-wrap items-start gap-x-3 gap-y-2.5 py-3 sm:flex-nowrap sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
        <Icon className={cn("size-6 shrink-0", KIND_TONE[file.kind])} />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-semibold leading-snug text-[var(--ink)]">{file.name}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 t-micro text-[var(--ink-3)]">
            <span className="uppercase">{t(`kind.${file.kind}`)}</span>
            <span>,</span>
            <span className="tabular-nums">{humanSize(file.size)}</span>
            {file.sealed && <Status tone="warning">{t("sealed")}</Status>}
          </p>
        </div>
      </div>
      <div className="order-last flex basis-full flex-wrap items-center gap-2 sm:order-none sm:basis-auto sm:shrink-0">
        {file.kind === "word" ? (
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenWord(file)}>
            <WordIcon className="size-4 text-[var(--info)]" /> {t("openWord")}
          </Button>
        ) : (
          <Button asChild variant="outline" size="sm">
            <a href={smetaFileUrl(file)} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="size-4" /> {t("open")}
            </a>
          </Button>
        )}
        <Button asChild size="sm">
          <a href={dlUrl(file)}>
            <Download className="size-4" /> {t("download")}
          </a>
        </Button>
      </div>
      {onRemove && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onRemove(file)}
          aria-label={`${t("removeFile")}: ${file.name}`}
          title={t("removeFile")}
          className="grid size-8 shrink-0 place-items-center rounded-[var(--radius-control)] text-[var(--ink-3)] transition-colors hover:text-[var(--danger)] disabled:opacity-50"
        >
          <X className="size-4" />
        </button>
      )}
    </li>
  );
}

/** Yangi son: raqami (taklif — oxirgisidan keyingi) va ixtiyoriy sana. */
export function NewSmetaSessionForm({
  suggested,
  disabled,
  onCancel,
  onSubmit,
}: {
  suggested: number;
  disabled: boolean;
  onCancel: () => void;
  onSubmit: (number: number, heldOn: string | null) => void;
}) {
  const t = useTranslations("kengash.smetaDocs");
  const tc = useTranslations("common");
  const [number, setNumber] = useState(String(suggested));
  const [date, setDate] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(Number(number), date || null);
      }}
    >
      <h3 className="mb-3 text-[1.0625rem] font-bold tracking-tight text-[var(--ink)]">{t("newSession")}</h3>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5 t-small text-[var(--ink-2)]">
          {t("number")}
          <Input type="number" min={1} required value={number} onChange={(e) => setNumber(e.target.value)} className="h-10 w-28" />
        </label>
        <label className="flex flex-col gap-1.5 t-small text-[var(--ink-2)]">
          {t("date")}
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 w-[10.5rem]" />
        </label>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={disabled}>{tc("cancel")}</Button>
          <Button type="submit" disabled={disabled}><Plus className="size-4" /> {t("create")}</Button>
        </div>
      </div>
    </form>
  );
}
