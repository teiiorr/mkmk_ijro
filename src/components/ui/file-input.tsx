"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { IconUpload, IconX } from "@tabler/icons-react";
import { FileKindIcon } from "@/components/files/file-kind-icon";
import { Button } from "@/components/ui-biib/Button";
import { cn } from "@/lib/utils";
import { Line } from "@/components/ui-biib/Line";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "className"> & {
  className?: string;
  /**
   * Tanlangan File bilan işga tuşadi (yoki tozalanganda null bilan). Ota komponentga
   * tanlovni özi boshqariş imkonini beradi — masalan, uni alohida "Add" tugmasi
   * ortida saqlab turiş yoki yuklaşdan oldin siqiş uçun — input.files ni qayta
   * öqimasdan. `onChange` ham baribir işga tuşadi.
   */
  onFileChange?: (file: File | null) => void;
  /** Çeklov izohi: masalan, eng katta hajm. */
  hint?: string;
};

/**
 * Ikki holatli fayl tanlagiç:
 *
 *   böş   → butun kenglikdagi katta tugma (kompyuterda faylni tortib taşlaş ham mumkin)
 *   töla  → bitta qator: fayl turi, nomi, almaştiriş, olib taşlaş
 *
 * Bitta mexanizm, UI ning har bir qismi uçun aniq bitta joy. Brauzerning öziga
 * xos "Choose File / No file chosen" körinişi çiqib qolmaydi; tugma yonida
 * noqulay turadigan alohida placeholder qatori ham yöq.
 */
export const FileInput = React.forwardRef<HTMLInputElement, Props>(
  ({ className, onChange, onFileChange, hint, ...props }, ref) => {
    const t = useTranslations();
    const internalRef = React.useRef<HTMLInputElement | null>(null);
    const [fileName, setFileName] = React.useState<string | null>(null);
    const [dragging, setDragging] = React.useState(false);

    function setRefs(el: HTMLInputElement | null) {
      internalRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = el;
    }

    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
      const picked = e.currentTarget.files?.[0] ?? null;
      setFileName(picked?.name ?? null);
      onChange?.(e);
      onFileChange?.(picked);
    }

    function openPicker() {
      internalRef.current?.click();
    }

    function clear() {
      if (internalRef.current) internalRef.current.value = "";
      setFileName(null);
      onFileChange?.(null);
    }

    function handleDrop(e: React.DragEvent) {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (!file || !internalRef.current) return;
      // Faylni DataTransfer orqali input.files ga joylaymiz, şunda input.files ni
      // öqiydigan kod özgarişsiz işlayveradi.
      const dt = new DataTransfer();
      dt.items.add(file);
      internalRef.current.files = dt.files;
      setFileName(file.name);
      // Yuborilgan 'change' handleChange ni işga tuşiradi, u esa onChange +
      // onFileChange ni çaqiradi — şu bois ularni bu yerda töğridan-töğri çaqirmaymiz (ikki marta işga tuşişining oldini oladi).
      internalRef.current.dispatchEvent(new Event("change", { bubbles: true }));
    }

    return (
      <div className={className}>
        <input
          ref={setRefs}
          type="file"
          className="sr-only"
          onChange={handleChange}
          {...props}
        />

        {fileName ? (
          <div className="flex min-h-16 items-center gap-3 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-2)] py-2 pl-3 pr-1">
            <FileKindIcon fileName={fileName} />
            <button type="button" onClick={openPicker} className="min-w-0 flex-1 text-left">
              <Line className="font-medium text-[var(--ink)]">{fileName}</Line>
              <span className="t-small text-[var(--link)]">{t("common.replaceFile")}</span>
            </button>
            <Button variant="ghost" size="40" icon={IconX} iconOnly aria-label={t("common.delete")} onClick={() => clear()} />
          </div>
        ) : (
          <button
            type="button"
            onClick={openPicker}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "flex w-full flex-col items-center gap-1 rounded-[var(--radius-control)] border-2 border-dashed px-4 py-6 text-center transition-colors",
              dragging ? "border-[var(--link)] bg-[var(--surface-2)]" : "border-[var(--line-strong)] [@media(hover:hover)]:hover:bg-[var(--surface-2)]",
            )}
          >
            <IconUpload aria-hidden className="size-8 text-[var(--accent-text)]" stroke={1.5} />
            <span className="font-semibold text-[var(--ink)]">{t("common.chooseFile")}</span>
            <span className="t-small text-[var(--ink-3)] [@media(hover:none)]:hidden">{t("common.orDropHere")}</span>
            {hint && <span className="t-small text-[var(--ink-3)]">{hint}</span>}
          </button>
        )}
      </div>
    );
  }
);
FileInput.displayName = "FileInput";
