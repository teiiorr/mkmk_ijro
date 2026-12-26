import { getTranslations } from "next-intl/server";
import { listPayables } from "@/server/queries/finance";
import { Section } from "@/components/ui-biib/Section";
import { Card } from "@/components/ui-biib/Card";
import { Rows, Row, RowText } from "@/components/ui-biib/Rows";
import { moneyText } from "@/lib/money-text";

// Kutish rangi: 14 kundan qizil, 7 kundan sariq, aks holda kulrang.
function ageColor(days: number | null): string {
  if (days == null) return "var(--ink-3)";
  if (days >= 14) return "var(--danger)";
  if (days >= 7) return "var(--warning)";
  return "var(--ink-3)";
}

/** Toʻlanadigan toʻlovlar — qabul qilingan, ammo hali toʻlanmagan bosqich toʻlovlari
 *  (eng koʻp kutganlari yuqorida). Moliya nimani toʻlashini va qancha kutilganini koʻradi. */
export async function PaymentsDueWidget({ registerLink }: { registerLink: boolean }) {
  const [t, tAll] = await Promise.all([getTranslations("dashboard.paymentsDue"), getTranslations()]);
  const { accepted } = await listPayables();
  if (accepted.length === 0) return null;

  const sorted = [...accepted].sort((a, b) => (b.daysSinceCompleted ?? 0) - (a.daysSinceCompleted ?? 0));
  const top = sorted.slice(0, 6);

  return (
    <Section title={t("title")} seeAllHref={registerLink ? "/projects/payments" : undefined} seeAllLabel={t("all")}>
      <Card>
        <Rows>
          {top.map((r) => (
            <Row key={r.stageId} href={`/projects/${r.projectId}`}>
              <RowText
                title={r.projectName}
                sub={[r.studioName, r.stageName].filter(Boolean).join(", ")}
                aside={
                  <>
                    <span className="block font-semibold text-[var(--ink)]">{moneyText(tAll, r.remaining, r.currency)}</span>
                    {r.daysSinceCompleted != null && r.daysSinceCompleted > 0 && (
                      <span className="t-small block" style={{ color: ageColor(r.daysSinceCompleted) }}>{t("daysWaiting", { n: r.daysSinceCompleted })}</span>
                    )}
                  </>
                }
              />
            </Row>
          ))}
        </Rows>
      </Card>
    </Section>
  );
}
