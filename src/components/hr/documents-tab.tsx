"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconFiles, IconFileUpload, IconTrash } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { FileRow } from "@/components/files/file-list";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FileInput } from "@/components/ui/file-input";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { formatDate } from "@/lib/dates";
import { humanSize } from "@/lib/files/file-kind";
import { fileArg } from "@/lib/files/send";
import { deleteEmployeeDocument, uploadEmployeeDocument } from "@/server/actions/employees";

type Doc = { id: string; title: string; documentType: string; fileUrl: string; fileSize: number | null; uploadedAt: Date | string };
const TYPES = ["contract", "passport", "diploma", "medical", "certificate", "other"] as const;

/** Xodim hujjatlari: bosilsa oçiladi, HR qöşadi va öçiradi. */
export function DocumentsTab({ userId, documents, canEdit }: { userId: string; documents: Doc[]; canEdit: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [pending, start] = useTransition();

  function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!file) return;
    start(async () => {
      try {
        const r = await uploadEmployeeDocument(userId, String(fd.get("type")), String(fd.get("title")).trim(), await fileArg(file));
        if (!r.ok) { toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        toast.success(t("common.saved"));
        setOpen(false);
        setFile(null);
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  async function remove(doc: Doc) {
    if (!(await confirm({ title: t("projects.stageDocs.deleteConfirm", { name: doc.title }), confirmLabel: t("common.delete"), tone: "danger" }))) return;
    start(async () => {
      try {
        await deleteEmployeeDocument(doc.id);
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {documents.length === 0 ? (
        <EmptyState compact icon={IconFiles} title={t("employees.docs.noDocs")} />
      ) : (
        <ul className="-my-2 divide-y divide-[var(--line)]">
          {documents.map((d) => (
            <FileRow
              key={d.id}
              href={d.fileUrl}
              name={d.title}
              fileName={d.fileUrl}
              sub={[t(`employees.docs.types.${d.documentType}` as "employees.docs.types.other"), humanSize(d.fileSize), formatDate(d.uploadedAt as Date, locale)].filter(Boolean).join(", ")}
            >
              {canEdit && <Button iconOnly variant="ghost" icon={IconTrash} className="-mr-3" disabled={pending} aria-label={`${t("common.delete")}: ${d.title}`} onClick={() => void remove(d)} />}
            </FileRow>
          ))}
        </ul>
      )}

      {canEdit && (
        <div className="flex justify-end">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button icon={IconFileUpload}>{t("employees.docs.add")}</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
              <DialogHeader>
                <DialogTitle>{t("employees.docs.add")}</DialogTitle>
              </DialogHeader>
              <form onSubmit={upload} className="flex min-w-0 flex-col gap-5">
                <Field id="doc-file" label={t("employees.docs.file")} required>
                  {(c) => <FileInput id={c.id} onFileChange={setFile} />}
                </Field>
                <Field id="doc-title" label={t("employees.docs.title")} required>
                  {(c) => <Input {...c} name="title" maxLength={255} autoComplete="off" />}
                </Field>
                <Field id="doc-type" label={t("employees.docs.type")} required>
                  {(c) => (
                    <NativeSelect {...c} name="type" defaultValue="contract">
                      {TYPES.map((type) => <option key={type} value={type}>{t(`employees.docs.types.${type}`)}</option>)}
                    </NativeSelect>
                  )}
                </Field>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>{t("common.cancel")}</Button>
                  <Button type="submit" loading={pending} disabled={!file}>{t("employees.docs.upload")}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}
