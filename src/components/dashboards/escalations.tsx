import { getTranslations } from "next-intl/server";
import { getOverdueStages } from "@/server/queries/dashboards";
import { Section } from "@/components/ui-biib/Section";
import { Card } from "@/components/ui-biib/Card";
import { Rows, Row, RowText } from "@/components/ui-biib/Rows";
import { Status } from "@/components/ui-biib/Status";

/** Diqqat talab qiladi: muddati oʻtgan bosqichlar (rahbar uchun). */
export async function EscalationsWidget() {
  const [t, stages] = await Promise.all([getTranslations("dashboard.escalations"), getOverdueStages()]);
  if (stages.length === 0) return null;

  return (
    <Section title={t("title")}>
      <Card>
        <Rows>
          {stages.map((s) => (
            <Row key={s.id} href={s.href}>
              <RowText title={s.projectName} sub={s.name} status={<Status tone="danger">{t("daysOverdue", { n: s.daysOverdue })}</Status>} />
            </Row>
          ))}
        </Rows>
      </Card>
    </Section>
  );
}
