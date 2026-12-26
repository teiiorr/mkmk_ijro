"use client";

import { useTranslations } from "next-intl";
import { IconCash } from "@tabler/icons-react";
import { AddPaymentButton } from "@/components/projects/add-payment-button";
import { MoneyBar } from "@/components/projects/money-bar";
import { Card } from "@/components/ui-biib/Card";
import { Line } from "@/components/ui-biib/Line";
import { IconTile } from "@/components/ui-biib/Rows";
import { moneyText } from "@/lib/money-text";

/**
 * Loyiha puli bir qaraşda: qança kerak, qança ötkazilgan, qança qoldi.
 * `stageId` berilsa, muharrir tölovni şu yerning özida qöşadi (u hozirgi bosqiçga yoziladi).
 */
export function MoneyCard({ needed, paid, currency, sponsor, stageId }: { needed: number | null; paid: number; currency: string; sponsor: boolean; stageId: string | null }) {
  const t = useTranslations();
  const left = needed != null ? Math.max(0, needed - paid) : null;

  return (
    <Card>
      <div className="flex items-center gap-3">
        <IconTile icon={IconCash} />
        <div className="min-w-0 flex-1">
          <h2 className="t-small text-[var(--ink-3)]">{t("projects.fields.budget")}</h2>
          <Line className="t-h3 tabular-nums text-[var(--ink)]">{needed != null ? moneyText(t, needed, currency) : t("projects.money.notSet")}</Line>
        </div>
      </div>

      {sponsor && <p className="mt-2 text-[var(--ink-2)]">{t("projects.funding.sponsor")}</p>}

      {needed != null && (
        <div className="mt-4">
          <MoneyBar
            share={needed ? (paid / needed) * 100 : 0}
            left={{ label: t("projects.money.paid"), value: moneyText(t, paid, currency) }}
            right={{ label: t("projects.money.left"), value: left === 0 ? t("projects.money.full") : moneyText(t, left ?? 0, currency) }}
          />
        </div>
      )}

      {stageId && (
        <div className="mt-4 flex justify-end">
          <AddPaymentButton stageId={stageId} currency={currency} />
        </div>
      )}
    </Card>
  );
}
