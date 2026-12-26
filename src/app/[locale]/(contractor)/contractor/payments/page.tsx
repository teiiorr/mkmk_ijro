import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/lib/auth";
import { Card } from "@/components/ui-biib/Card";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Rows, Row } from "@/components/ui-biib/Rows";
import { Status } from "@/components/ui-biib/Status";
import { StudioMoney } from "@/components/contractor/studio-money";
import { moneyText } from "@/lib/money-text";
import { formatDate } from "@/lib/dates";
import { getStudioCompany, getStudioPayments } from "@/server/queries/studio";
import { Line } from "@/components/ui-biib/Line";

export const dynamic = "force-dynamic";

// Studiya: oʻz loyihalari bosqichlari boʻyicha barcha toʻlovlar (faqat oʻqish).
export default async function StudioPaymentsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const locale = await getLocale();
  const company = await getStudioCompany(session.user.email);
  if (!company) notFound();

  const { items, totals } = await getStudioPayments(company.id);

  return (
    <div>
      <PageHeader title={t("studio.payments.title")} />
      <div className="flex min-w-0 flex-col gap-5">
        <StudioMoney totals={totals} />
        {items.length > 0 && (
          <Card>
            <Rows>
              {items.map((p) => (
                <Row key={p.id} href={`/contractor/projects/${p.projectId}`}>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3">
                      <Line still className="font-semibold text-[var(--ink)]">{p.projectName}</Line>
                      <span className="shrink-0 font-semibold tabular-nums text-[var(--ink)]">{moneyText(t, p.amount, p.currency)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center justify-between gap-3">
                      <Line className="text-[var(--ink-3)]">{[p.stageName, p.paidAt ? formatDate(p.paidAt, locale) : t("staffX.paymentsRegister.dateUnknown"), p.note].filter(Boolean).join(", ")}</Line>
                      <Status tone={p.status === "paid" ? "success" : "warning"} className="shrink-0">{t(p.status === "paid" ? "studio.payments.paid" : "studio.payments.pending")}</Status>
                    </span>
                  </span>
                </Row>
              ))}
            </Rows>
          </Card>
        )}
      </div>
    </div>
  );
}
