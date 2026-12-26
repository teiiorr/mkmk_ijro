"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPlus } from "@tabler/icons-react";
import { FolderField } from "@/components/files/folder-field";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileInput } from "@/components/ui/file-input";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { FormMessage } from "@/components/ui-biib/FormMessage";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { humanSize } from "@/lib/files/file-kind";
import { compressImage } from "@/lib/images/compress";

const ERRORS = { file_empty: "emptyFile", ext_forbidden: "forbiddenType" } as const;

/**
 * "Hujjat qöşiş": fayl tanlanadi, kerak bölsa papkasi, keyin yuklanadi. Katta rasmlar yuborişdan oldin
 * brauzerning özida kiçraytiriladi. Bosqiç, loyiha va studiya hujjatlari uçun bitta.
 */
export function AddFileButton({
  endpoint,
  params,
  kinds,
  folders,
  maxBytes,
  variant = "glass",
}: {
  endpoint: "stage-docs" | "studio-docs" | "project-docs";
  params: Record<string, string>;
  /** Hujjat turlari: berilsa, bittasi tanlanadi. */
  kinds?: { value: string; label: string }[];
  /** Berilmasa, papka soralmaydi. */
  folders?: string[];
  maxBytes: number;
  variant?: "primary" | "glass";
}) {
  const t = useTranslations();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState(kinds?.[0]?.value ?? "");
  const [folder, setFolder] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tooLarge = t("projects.stageDocs.tooLarge", { max: humanSize(maxBytes) });

  function change(next: boolean) {
    if (busy) return;
    setOpen(next);
    setFile(null);
    setFolder("");
    setError(null);
  }

  async function upload(event: React.FormEvent) {
    event.preventDefault();
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { file: ready } = await compressImage(file).catch(() => ({ file }));
      if (ready.size > maxBytes) {
        setError(tooLarge);
        return;
      }
      const query = new URLSearchParams({ ...params, name: ready.name });
      if (kind) query.set("kind", kind);
      if (folder.trim()) query.set("category", folder.trim());
      const response = await fetch(`/api/files/${endpoint}?${query}`, {
        method: "POST",
        headers: { "content-type": ready.type || "application/octet-stream" },
        body: ready,
      });
      if (!response.ok) {
        const { error: code } = (await response.json().catch(() => ({}))) as { error?: string };
        const known = ERRORS[code as keyof typeof ERRORS];
        setError(code === "file_too_large" ? tooLarge : t(known ? `projects.stageDocs.${known}` : "projects.stageDocs.uploadError"));
        return;
      }
      toast.success(t("projects.stageDocs.added"));
      setOpen(false);
      setFile(null);
      router.refresh();
    } catch {
      setError(t("projects.stageDocs.uploadError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant={variant} icon={IconPlus} onClick={() => change(true)}>
        {t("projects.stageDocs.add")}
      </Button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{t("projects.stageDocs.add")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void upload(e)} className="flex flex-col gap-5">
            <FileInput onFileChange={(next) => { setFile(next); setError(null); }} disabled={busy} hint={t("projects.stageDocs.sizeHint", { max: humanSize(maxBytes) })} />
            {kinds && (
              <Field id={`${endpoint}-kind`} label={t("projects.projectDocs.kind")}>
                {(control) => (
                  <NativeSelect {...control} value={kind} onChange={(e) => setKind(e.target.value)}>
                    {kinds.map((k) => (
                      <option key={k.value} value={k.value}>{k.label}</option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
            )}
            {folders && <FolderField id={`${endpoint}-folder`} folders={folders} value={folder} onChange={setFolder} />}
            <FormMessage id={`${endpoint}-error`} tone="error">{error}</FormMessage>
            <DialogFooter>
              <Button variant="ghost" onClick={() => change(false)} disabled={busy}>{t("common.cancel")}</Button>
              <Button type="submit" loading={busy} disabled={!file}>{t(busy ? "projects.stageDocs.uploading" : "common.add")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
