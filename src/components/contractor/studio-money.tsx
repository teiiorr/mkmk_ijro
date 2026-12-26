import { useTranslations } from "next-intl";
import { IconCash } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { MoneyBar } from "@/components/projects/money-bar";
import { Card } from "@/components/ui-biib/Card";
import { moneyText } from "@/lib/money-text";

/** Studiyaga qança ötkazilgan va qançasi kutilmoqda. Valyutalar qöşilmaydi: har biri alohida karta. */
export function StudioMoney({ totals }: { totals: { currency: string; paid: number; pending: number }[] }) {
  const t = useTranslations();
  if (totals.length === 0) {
    return (
      <Card>
        <EmptyState compact icon={IconCash} title={t("studio.payments.empty")} />
      </Card>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {totals.map((x) => (
        <Card key={x.currency}>
          <MoneyBar
            share={x.paid + x.pending > 0 ? (x.paid / (x.paid + x.pending)) * 100 : 0}
            left={{ label: t("studio.payments.paid"), value: moneyText(t, x.paid, x.currency) }}
            right={{ label: t("studio.payments.pending"), value: moneyText(t, x.pending, x.currency) }}
          />
        </Card>
      ))}
    </div>
  );
}
