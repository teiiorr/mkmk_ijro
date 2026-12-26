import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { canUserEditProjects } from "@/lib/permissions/grants";
import { getProjectFormOptions } from "@/server/queries/project-form";
import { ProjectForm } from "@/components/projects/project-form";
import { BackButton } from "@/components/ui/back-button";
import { PageHeader } from "@/components/ui-biib/PageHeader";

export default async function NewProjectPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!(await canUserEditProjects(session.user))) redirect("/projects");
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const options = await getProjectFormOptions(locale);
  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader back={<BackButton fallbackHref="/projects" />} title={t("projects.newTitle")} />
      <ProjectForm {...options} />
    </div>
  );
}
