import { getTranslations } from "next-intl/server";
import { Section } from "@/components/ui-biib/Section";
import { Stats } from "@/components/ui-biib/Stats";
import { getStudioScorecard } from "@/server/queries/studio";

/** Studiya samaradorligi: muddatga rioya, yakunlangan bosqiçlar, qaytarişlar. */
export async function StudioScorecard({ companyId }: { companyId: string }) {
  const t = await getTranslations("contractors.scorecard");
  const s = await getStudioScorecard(companyId);
  // Hali bitta ham bosqiç yakunlanmagan bölsa, ölçaydigan narsa yöq.
  if (s.completedStages === 0) return null;
  const onTime = s.onTimePct;
  return (
    <Section title={t("title")}>
      <Stats
        items={[
          { label: t("onTime"), value: onTime == null ? null : `${onTime}%`, tone: onTime == null ? undefined : onTime >= 85 ? "success" : onTime >= 60 ? "warning" : "danger" },
          { label: t("completedStages"), value: String(s.completedStages) },
          { label: t("avgDuration"), value: s.avgDurationDays == null ? null : t("days", { n: s.avgDurationDays }) },
          { label: t("revisions"), value: String(s.revisions), tone: s.revisions > 0 ? "warning" : undefined },
          { label: t("projects"), value: `${s.completedProjects}/${s.projectCount}` },
        ]}
      />
    </Section>
  );
}
