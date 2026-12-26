"use client";
import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useTranslations } from "next-intl";
import { IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { Line } from "@/components/ui-biib/Line";
import { cn } from "@/lib/utils";

export type LightboxImage = { url: string; name: string; caption?: string };

/**
 * Suratni katta köriş. Orqa fon mavzu rangida (kunduzgi mavzuda qora ekran yöq), nomi surat ostida.
 * Fokus, Escape va orqaga qaytişni Radix Dialog boşqaradi, klaviaturadagi strelkalar suratni almaştiradi.
 */
export function ImageLightbox({ images, index = 0, onClose, onNavigate }: { images: LightboxImage[]; index?: number; onClose: () => void; onNavigate?: (i: number) => void }) {
  const t = useTranslations("common");
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const img = images[index];
  const last = images.length - 1;

  useEffect(() => {
    if (!onNavigate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" && index > 0) onNavigate(index - 1);
      if (e.key === "ArrowRight" && index < last) onNavigate(index + 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onNavigate, index, last]);

  if (!img) return null;
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay data-dialog-overlay="" className="fixed inset-0 z-toast bg-[color-mix(in_srgb,var(--bg)_96%,transparent)]" />
        <Dialog.Content
          aria-describedby={undefined}
          onClick={onClose}
          className="fixed inset-0 z-toast flex flex-col items-center justify-center gap-4 p-4 pb-[max(1rem,var(--safe-bottom))] pt-[calc(4.5rem+var(--safe-top))] focus:outline-none"
        >
          <Dialog.Close asChild>
            <Button variant="glass" icon={IconX} iconOnly aria-label={t("close")} className="absolute right-4 top-[max(1rem,var(--safe-top))]" />
          </Dialog.Close>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={img.url}
            src={img.url}
            alt={img.name}
            decoding="async"
            onClick={(e) => e.stopPropagation()}
            onLoad={() => setLoadedUrl(img.url)}
            onError={() => setLoadedUrl(img.url)}
            className={cn("min-h-0 max-w-full rounded-[var(--radius-control)] object-contain transition-opacity duration-200", loadedUrl === img.url ? "opacity-100" : "opacity-0")}
          />
          <div className="flex w-full max-w-xl items-center justify-between gap-3" onClick={(e) => e.stopPropagation()}>
            {onNavigate && last > 0 && <Button variant="glass" icon={IconChevronLeft} iconOnly aria-label={t("previous")} disabled={index === 0} onClick={() => onNavigate(index - 1)} />}
            <div className="min-w-0 flex-1 text-center">
              <Dialog.Title className="t-h3 text-[var(--ink)]"><Line>{img.name}</Line></Dialog.Title>
              {(img.caption || last > 0) && (
                <Line className="t-small text-[var(--ink-3)]">{[img.caption, last > 0 && `${index + 1} / ${images.length}`].filter(Boolean).join(", ")}</Line>
              )}
            </div>
            {onNavigate && last > 0 && <Button variant="glass" icon={IconChevronRight} iconOnly aria-label={t("next")} disabled={index === last} onClick={() => onNavigate(index + 1)} />}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
