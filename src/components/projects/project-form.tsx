"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { EmployeePicker, type PickerPerson } from "@/components/ui/employee-picker";
import { MoneyField } from "@/components/ui/money-field";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Disclosure } from "@/components/ui-biib/Disclosure";
import { Field } from "@/components/ui-biib/Field";
import { FormMessage } from "@/components/ui-biib/FormMessage";
import { Input } from "@/components/ui-biib/Input";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { Textarea } from "@/components/ui-biib/Textarea";
import { PROJECT_GENRES } from "@/lib/projects/genres";
import { shortName } from "@/lib/names";
import { createContractor, createProject, updateProject } from "@/server/actions/projects";

type Option = { id: string; name: string };
type Values = {
  name: string;
  description: string;
  legalBasis: string;
  contactPhone: string;
  contactNote: string;
  fundingSource: "state" | "sponsor";
  budget: string;
  startDate: string;
  deadline: string;
  genre: string;
};
export type EditableProject = Values & { id: string; type: "internal" | "external"; budgetCurrency: string; curatorUserIds: string[] };

const EMPTY: Values = { name: "", description: "", legalBasis: "", contactPhone: "", contactNote: "", fundingSource: "state", budget: "", startDate: "", deadline: "", genre: "" };

/**
 * Loyiha yaratiş va tahrirlaş uçun bitta forma. Muhim savollar tepada, qolganlari
 * "Qöşimça maʼlumot" içida. Rejissyor va studiya faqat yaratişda söraladi: keyin ular
 * loyiha sahifasining özida özgartiriladi.
 */
export function ProjectForm({ project, types, companies, people }: { project?: EditableProject; types: Option[]; companies: Option[]; people: PickerPerson[] }) {
  const t = useTranslations();
  const router = useRouter();
  const [values, setValues] = useState<Values>(project ?? EMPTY);
  const [typeId, setTypeId] = useState("");
  const [director, setDirector] = useState("");
  const [studio, setStudio] = useState("");
  const [curators, setCurators] = useState<string[]>(project?.curatorUserIds ?? []);
  const [nameError, setNameError] = useState(false);
  const [typeError, setTypeError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const bind = (key: keyof Values) => ({
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setValues((v) => ({ ...v, [key]: e.target.value })),
  });

  /** Yozilgan nom röyxatda bölsa öşa studiya, bölmasa yangi studiya yaratiladi. */
  async function studioId(): Promise<string | null> {
    const name = studio.trim();
    if (!name) return null;
    const known = companies.find((c) => c.name.trim().toLowerCase() === name.toLowerCase());
    return known?.id ?? (await createContractor({ name, contactPhone: values.contactPhone.trim() || null })).id;
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const short = values.name.trim().length < 2;
    const untyped = !project && !typeId;
    setNameError(short);
    setTypeError(untyped);
    if (short || untyped) {
      document.getElementById(short ? "project-name" : "project-type")?.focus();
      return;
    }
    const common = {
      name: values.name.trim(),
      description: values.description.trim() || null,
      legalBasis: values.legalBasis.trim() || null,
      contactPhone: values.contactPhone.trim() || null,
      contactNote: values.contactNote.trim() || null,
      fundingSource: values.fundingSource,
      budget: values.budget ? Number(values.budget) : null,
      startDate: values.startDate || null,
      deadline: values.deadline || null,
      genre: values.genre || null,
    };
    start(async () => {
      try {
        if (project) {
          const result = await updateProject(project.id, { ...common, type: project.type, budgetCurrency: project.budgetCurrency, curatorUserIds: curators });
          if (!result.ok) return setError(t(`common.actionErrors.${result.error}` as "common.actionErrors.not_found"));
          toast.success(t("projects.saved"));
          router.push(`/projects/${project.id}`);
          router.refresh();
          return;
        }
        const externalCompanyId = await studioId();
        const result = await createProject({
          ...common,
          type: externalCompanyId ? "external" : "internal",
          externalCompanyId,
          projectTypeId: typeId,
          directorName: director.trim() || null,
          curatorUserId: curators[0] ?? null,
          budgetCurrency: "UZS",
        });
        if (!result.ok) return setError(t(`common.actionErrors.${result.error}` as "common.actionErrors.not_found"));
        toast.success(t("projects.created"));
        router.push(`/projects/${result.id}`);
      } catch {
        setError(t("common.error"));
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Card className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id="project-name" label={t("projects.fields.name")} required error={nameError ? t("projects.fields.nameRequired") : undefined} className="sm:col-span-2">
          {(control) => <Input {...control} {...bind("name")} maxLength={255} autoComplete="off" />}
        </Field>
        {!project && (
          <>
            <Field id="project-type" label={t("projects.fields.projectType")} hint={t("projects.fields.projectTypeHint")} required error={typeError ? t("projects.fields.projectTypePlaceholder") : undefined} className="sm:col-span-2">
              {(control) => (
                <NativeSelect {...control} value={typeId} onChange={(e) => setTypeId(e.target.value)}>
                  <option value="">{t("projects.fields.projectTypePlaceholder")}</option>
                  {types.map((type) => (
                    <option key={type.id} value={type.id}>{type.name}</option>
                  ))}
                </NativeSelect>
              )}
            </Field>
            <Field id="project-director" label={t("projects.fields.director")}>
              {(control) => <Input {...control} value={director} onChange={(e) => setDirector(e.target.value)} maxLength={255} autoComplete="off" autoCapitalize="words" />}
            </Field>
            <Field id="project-studio" label={t("projects.fields.contractor")}>
              {(control) => (
                <>
                  <Input {...control} list="project-studio-list" value={studio} onChange={(e) => setStudio(e.target.value)} maxLength={255} autoComplete="off" />
                  <datalist id="project-studio-list">
                    {companies.map((c) => <option key={c.id} value={c.name} />)}
                  </datalist>
                </>
              )}
            </Field>
          </>
        )}
        <Field id="project-phone" label={t("projects.fields.contactPhone")} hint={t("projects.fields.contactPhoneHint")}>
          {(control) => <Input {...control} {...bind("contactPhone")} type="tel" inputMode="tel" maxLength={100} autoComplete="off" />}
        </Field>
        <Field id="project-deadline" label={t("projects.fields.deadline")}>
          {(control) => <Input {...control} {...bind("deadline")} type="date" />}
        </Field>
        <div className="sm:col-span-2">
          <MoneyField id="project-budget" label={t("projects.fields.budget")} value={values.budget} onValueChange={(budget) => setValues((v) => ({ ...v, budget }))} />
        </div>
        <Field id="project-description" label={t("projects.fields.description")} hint={t("projects.fields.descriptionHint")} className="sm:col-span-2">
          {(control) => <Textarea {...control} {...bind("description")} rows={5} />}
        </Field>
        <Field id="project-basis" label={t("projects.fields.legalBasis")} hint={t("projects.fields.legalBasisHint")} className="sm:col-span-2">
          {(control) => <Textarea {...control} {...bind("legalBasis")} rows={3} maxLength={5000} />}
        </Field>
      </Card>

      <Disclosure title={t("common.moreInfo")}>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field id="project-start" label={t("projects.fields.startDate")}>
            {(control) => <Input {...control} {...bind("startDate")} type="date" />}
          </Field>
          <Field id="project-funding" label={t("projects.fields.fundingSource")}>
            {(control) => (
              <NativeSelect {...control} {...bind("fundingSource")}>
                <option value="state">{t("projects.funding.state")}</option>
                <option value="sponsor">{t("projects.funding.sponsor")}</option>
              </NativeSelect>
            )}
          </Field>
          <Field id="project-note" label={t("projects.fields.contactNote")}>
            {(control) => <Input {...control} {...bind("contactNote")} maxLength={255} autoComplete="off" />}
          </Field>
          <Field id="project-genre" label={t("projects.fields.genre")}>
            {(control) => (
              <NativeSelect {...control} {...bind("genre")}>
                <option value="">{t("common.notSpecified")}</option>
                {PROJECT_GENRES.map((genre) => (
                  <option key={genre} value={genre}>{t(`projects.genre.${genre}` as "projects.genre.film")}</option>
                ))}
              </NativeSelect>
            )}
          </Field>
          {people.length > 0 && (
            <div className="flex flex-col gap-2 sm:col-span-2">
              <p className="t-label text-[var(--ink)]">{t("projects.fields.curator")}</p>
              <EmployeePicker
                people={people}
                selectedIds={curators}
                onToggle={(id) => setCurators((list) => (project ? (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]) : list.includes(id) ? [] : [id]))}
                formatName={shortName}
              />
            </div>
          )}
        </div>
      </Disclosure>

      <FormMessage id="project-form-error" tone="error">{error}</FormMessage>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => router.back()} disabled={pending}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" loading={pending}>
          {project ? t("common.save") : t("common.create")}
        </Button>
      </div>
    </form>
  );
}
