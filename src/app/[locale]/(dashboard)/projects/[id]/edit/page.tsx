import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { canUserEditProjects } from "@/lib/permissions/grants";
import { getProject } from "@/server/queries/projects";
import { getProjectFormOptions } from "@/server/queries/project-form";
import { ProjectForm } from "@/components/projects/project-form";
import { BackButton } from "@/components/ui/back-button";
import { PageHeader } from "@/components/ui-biib/PageHeader";

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { id } = await params;
  if (!(await canUserEditProjects(session.user))) redirect(`/projects/${id}`);
  const [t, locale, data] = await Promise.all([getTranslations(), getLocale(), getProject(id)]);
  if (!data) notFound();
  const options = await getProjectFormOptions(locale);
  const p = data.project;
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader back={<BackButton fallbackHref={`/projects/${id}`} />} title={t("projects.edit.title")} />
      <ProjectForm
        {...options}
        project={{
          id: p.id,
          type: p.type === "external" ? "external" : "internal",
          name: p.name,
          description: p.description ?? "",
          legalBasis: p.legalBasis ?? "",
          contactPhone: p.contactPhone ?? "",
          contactNote: p.contactNote ?? "",
          fundingSource: p.fundingSource === "sponsor" ? "sponsor" : "state",
          budget: p.budget != null ? String(Number(p.budget)) : "",
          budgetCurrency: p.budgetCurrency,
          startDate: p.startDate ?? "",
          deadline: p.deadline ?? "",
          genre: p.genre ?? "",
          curatorUserIds: data.curators.map((c) => c.id),
        }}
      />
    </div>
  );
}
