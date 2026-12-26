"use client";
import { useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { IconCamera, IconMapPin, IconShieldCheck, IconTag, IconUser, IconWorld } from "@tabler/icons-react";
import { InfoRow } from "@/components/projects/info-row";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Field } from "@/components/ui-biib/Field";
import { Textarea } from "@/components/ui-biib/Textarea";
import { formatDate } from "@/lib/dates";
import { updateContractorNotes } from "@/server/actions/projects";
import { StudioLogo } from "./studio-list";

type Company = {
  id: string;
  contactPerson: string | null;
  logoUrl: string | null;
  address: string | null;
  website: string | null;
  specialization: string | null;
  ndaAcceptedAt: Date | null;
  notes: string | null;
};

/** Studiya haqida qolgan maʼlumotlar: logotipi, manzili, sayti va içki qaydlar. Telefon va poçta sahifa boşida. */
export function StudioInfoCard({ company, canManage = true }: { company: Company; canManage?: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  const site = company.website && (company.website.startsWith("http") ? company.website : `https://${company.website}`);
  const facts = [company.contactPerson, company.specialization, company.website, company.address, company.ndaAcceptedAt].some(Boolean);

  return (
    <div className="flex flex-col gap-4">
      {canManage && <LogoCard companyId={company.id} logoUrl={company.logoUrl} />}
      {facts && (
        <Card bare className="overflow-hidden px-4 sm:px-5">
          <ul className="split-list">
            {company.contactPerson && <InfoRow icon={IconUser} label={t("contractors.fields.contactPerson")} value={company.contactPerson} />}
            {company.specialization && <InfoRow icon={IconTag} label={t("contractors.detail.specialization")} value={company.specialization} />}
            {site && <InfoRow icon={IconWorld} label={t("contractors.detail.website")} value={company.website!} href={site} newTab />}
            {company.address && <InfoRow icon={IconMapPin} label={t("employees.profile.address")} value={company.address} />}
            {company.ndaAcceptedAt && <InfoRow icon={IconShieldCheck} label="NDA" value={formatDate(company.ndaAcceptedAt, locale)} />}
          </ul>
        </Card>
      )}
      {(canManage || company.notes?.trim()) && <NotesCard companyId={company.id} initial={company.notes ?? ""} canManage={canManage} />}
    </div>
  );
}

function LogoCard({ companyId, logoUrl }: { companyId: string; logoUrl: string | null }) {
  const t = useTranslations("contractors");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function upload(file: File) {
    if (!file.type.startsWith("image/")) return;
    setUploading(true);
    try {
      const res = await fetch(`/api/files/studio-logo?companyId=${companyId}&name=${encodeURIComponent(file.name)}`, {
        method: "POST",
        body: file,
        headers: { "Content-Type": file.type },
      });
      if (!res.ok) throw new Error("upload failed");
      toast.success(t("logoSaved"));
      router.refresh();
    } catch {
      toast.error(t("logoError"));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card className="flex items-center gap-3">
      <StudioLogo url={logoUrl} />
      <Button variant="glass" icon={IconCamera} loading={uploading} onClick={() => input.current?.click()} className="ml-auto">
        {t("uploadLogo")}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label={t("uploadLogo")}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = "";
        }}
      />
    </Card>
  );
}

function NotesCard({ companyId, initial, canManage }: { companyId: string; initial: string; canManage: boolean }) {
  const t = useTranslations("contractors.detail");
  const tr = useTranslations();
  const [saved, setSaved] = useState(initial);
  const [notes, setNotes] = useState(initial);
  const [pending, start] = useTransition();

  function save() {
    start(async () => {
      try {
        const r = await updateContractorNotes(companyId, notes);
        if (!r.ok) { toast.error(tr(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        setSaved(notes);
        toast.success(t("notesSaved"));
      } catch {
        toast.error(tr("common.error"));
      }
    });
  }

  if (!canManage) {
    return (
      <Card>
        <h3 className="mb-1 font-semibold text-[var(--ink)]">{t("notes")}</h3>
        <p className="whitespace-pre-wrap text-[var(--ink-2)] [overflow-wrap:anywhere]">{notes}</p>
      </Card>
    );
  }
  return (
    <Card className="flex flex-col gap-3">
      <Field id="studio-notes" label={t("notes")}>
        {(control) => <Textarea {...control} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("notesPlaceholder")} rows={3} />}
      </Field>
      {notes !== saved && (
        <div className="flex justify-end">
          <Button onClick={save} loading={pending}>{t("notesSave")}</Button>
        </div>
      )}
    </Card>
  );
}
