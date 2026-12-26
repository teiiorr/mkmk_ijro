import { getTranslations } from "next-intl/server";
import { MoneyBar } from "@/components/projects/money-bar";
import { Card } from "@/components/ui-biib/Card";
import { Section } from "@/components/ui-biib/Section";
import { moneyText } from "@/lib/money-text";
import { getProjectPaymentsSummary } from "@/server/queries/dashboards";

/** Hamma loyihalar puli: qança kerak, qança ötkazilgan, qança qoldi. Faqat pulni köriş huquqi borlarga. */
export async function PaymentsSummary({ registerLink }: { registerLink: boolean }) {
  const [t, pay] = await Promise.all([getTranslations(), getProjectPaymentsSummary()]);
  if (pay.needed === 0 && pay.paid === 0) return null;
  const left = Math.max(0, pay.needed - pay.paid);

  return (
    <Section title={t("dashboard.manager.paymentsTitle")} seeAllHref={registerLink ? "/projects/payments" : undefined} seeAllLabel={t("nav.payments")}>
      <Card>
        <p className="t-small text-[var(--ink-3)]">{t("projects.fields.budget")}</p>
        <p className="t-h1 mb-4 tabular-nums text-[var(--ink)]">{moneyText(t, pay.needed)}</p>
        <MoneyBar
          share={pay.needed > 0 ? (pay.paid / pay.needed) * 100 : 100}
          left={{ label: t("projects.money.paid"), value: moneyText(t, pay.paid) }}
          right={{ label: t("projects.money.left"), value: moneyText(t, left) }}
        />
      </Card>
    </Section>
  );
}
