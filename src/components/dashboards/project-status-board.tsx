import { getTranslations } from "next-intl/server";
import { Section } from "@/components/ui-biib/Section";
import { getProjectStatusRows } from "@/server/queries/dashboards";
import { ProjectStatusSearch } from "./project-status-search";

/** Har bir loyihaning joriy holati, qidiruv bilan. Bosh sahifaning eng yuqorisida. */
export async function ProjectStatusBoard() {
  const [t, rows] = await Promise.all([getTranslations("dashboard.currentStatus"), getProjectStatusRows()]);
  return (
    <Section title={t("title")}>
      <ProjectStatusSearch projects={rows} />
    </Section>
  );
}
