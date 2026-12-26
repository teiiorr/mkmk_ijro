"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconPhoto } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { Card } from "@/components/ui-biib/Card";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { SmoothImage } from "@/components/ui/smooth-image";
import { formatDate } from "@/lib/dates";
import { Line } from "@/components/ui-biib/Line";

type GalleryImage = { id: string; fileUrl: string; fileName: string; uploadedAt: Date | string; projectName: string };

/** Studiya suratlari: loyiha böyiça tanlaş, bosilganda katta körinadi. Nomi surat ostida. */
export function StudioGallery({ images, projects }: { images: GalleryImage[]; projects: { id: string; name: string }[] }) {
  const t = useTranslations("contractors.detail.gallery");
  const locale = useLocale();
  const [project, setProject] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const shown = project === null ? images : images.filter((i) => i.projectName === project);

  if (images.length === 0) {
    return (
      <Card>
        <EmptyState icon={IconPhoto} title={t("empty")} />
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      {projects.length > 1 && (
        <div className="chips" role="group">
          <button type="button" aria-pressed={project === null} onClick={() => setProject(null)} className="chip">{t("allProjects")}</button>
          {projects.map((p) => (
            <button key={p.id} type="button" aria-pressed={project === p.name} onClick={() => setProject(p.name)} className="chip">{p.name}</button>
          ))}
        </div>
      )}
      <ul className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((img, i) => (
          <li key={img.id}>
            <button type="button" onClick={() => setOpen(i)} className="pressable block w-full text-left">
              <span className="block aspect-square overflow-hidden rounded-[var(--radius-control)] bg-[var(--surface-2)]">
                <SmoothImage src={img.fileUrl} alt="" className="size-full object-cover" />
              </span>
              <Line className="mt-1.5 font-medium text-[var(--ink)]">{img.fileName}</Line>
              <Line still className="t-small text-[var(--ink-3)]">{img.projectName}</Line>
            </button>
          </li>
        ))}
      </ul>
      {open !== null && (
        <ImageLightbox
          images={shown.map((i) => ({ url: i.fileUrl, name: i.fileName, caption: formatDate(i.uploadedAt, locale) }))}
          index={open}
          onClose={() => setOpen(null)}
          onNavigate={setOpen}
        />
      )}
    </div>
  );
}
