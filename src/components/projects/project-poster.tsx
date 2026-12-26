"use client";
import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPhoto, IconPhotoEdit, IconPlus, IconTrash } from "@tabler/icons-react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { SmoothImage } from "@/components/ui/smooth-image";
import { Button } from "@/components/ui-biib/Button";
import { ButtonSpinner } from "@/components/ui-biib/ButtonSpinner";
import { Card } from "@/components/ui-biib/Card";
import { Line } from "@/components/ui-biib/Line";
import { IconTile } from "@/components/ui-biib/Rows";
import { compressImage } from "@/lib/images/compress";
import { removeProjectPoster, setProjectPoster } from "@/server/actions/projects";

/** Poster: butunicha körinadi (yuzlar qirqilmaydi), bosilsa kattalaşadi. Hali yöq bölsa, qöşiş qatori. */
export function ProjectPoster({ projectId, posterUrl, name, canManage }: { projectId: string; posterUrl: string | null; name: string; canManage: boolean }) {
  const t = useTranslations();
  const confirm = useConfirm();
  const input = useRef<HTMLInputElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const [pending, start] = useTransition();

  const run = (action: () => Promise<unknown>) =>
    start(async () => {
      try {
        await action();
      } catch {
        toast.error(t("common.error"));
      }
    });
  const upload = (raw: File) =>
    run(async () => {
      const { file } = await compressImage(raw, { targetBytes: 900 * 1024, maxDimension: 1800 });
      await setProjectPoster(projectId, file);
    });
  async function remove() {
    if (await confirm({ title: t("projects.poster.removeConfirm"), confirmLabel: t("common.delete"), tone: "danger" })) run(() => removeProjectPoster(projectId));
  }

  const picker = canManage && (
    <input
      ref={input}
      type="file"
      accept="image/*"
      className="hidden"
      aria-label={t("projects.poster.add")}
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) upload(file);
        e.target.value = "";
      }}
    />
  );

  if (!posterUrl) {
    return (
      <Card bare className="overflow-hidden">
        <button type="button" disabled={pending} onClick={() => input.current?.click()} className="flex min-h-[4.25rem] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-[var(--glass)] sm:px-5 [@media(hover:hover)]:hover:bg-[var(--glass)]">
          <IconTile icon={IconPhoto} />
          <Line className="flex-1 text-[var(--ink-2)]">{t("projects.poster.add")}</Line>
          <span aria-hidden className="grid size-11 shrink-0 place-items-center text-[var(--link)]">{pending ? <ButtonSpinner size={22} /> : <IconPlus size={22} stroke={1.75} />}</span>
        </button>
        {picker}
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <button type="button" onClick={() => setZoomed(true)} aria-label={name} className="pressable relative block aspect-[4/3] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface-2)]">
        <SmoothImage src={posterUrl} alt="" className="size-full object-contain" />
      </button>
      {canManage && (
        <div className="flex justify-end gap-2">
          <Button iconOnly variant="glass" icon={IconTrash} aria-label={t("common.delete")} disabled={pending} onClick={() => void remove()} />
          <Button variant="glass" icon={IconPhotoEdit} loading={pending} onClick={() => input.current?.click()}>{t("projects.poster.change")}</Button>
        </div>
      )}
      {picker}
      {zoomed && <ImageLightbox images={[{ url: posterUrl, name }]} onClose={() => setZoomed(false)} />}
    </div>
  );
}
