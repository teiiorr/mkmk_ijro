"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";

const NEW = "\u0000new";

/** Papka tanlaş: borlaridan biri, papkasiz yoki yangi nom bilan. */
export function FolderField({ id, folders, value, onChange }: { id: string; folders: string[]; value: string; onChange: (folder: string) => void }) {
  const t = useTranslations("projects.stageDocs");
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Field id={id} label={t("folder")}>
        {(control) => (
          <NativeSelect
            {...control}
            value={adding ? NEW : value}
            onChange={(e) => {
              setAdding(e.target.value === NEW);
              onChange(e.target.value === NEW ? "" : e.target.value);
            }}
          >
            <option value="">{t("noFolder")}</option>
            {folders.map((folder) => (
              <option key={folder} value={folder}>{folder}</option>
            ))}
            <option value={NEW}>{t("newFolder")}</option>
          </NativeSelect>
        )}
      </Field>
      {adding && (
        <Field id={`${id}-new`} label={t("newFolderPlaceholder")}>
          {(control) => <Input {...control} value={value} maxLength={120} autoFocus onChange={(e) => onChange(e.target.value)} />}
        </Field>
      )}
    </>
  );
}
