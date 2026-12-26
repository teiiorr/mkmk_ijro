import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ExportButton } from "@/components/ui-biib/ExportButton";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { ReportsTabs } from "./reports-tabs";

/**
 * Hisobotlarning umumiy sarlavhasi: nomi, yuklab oliş tugmasi va turlari. Yuklaniş paytida ham şu sarlavha
 * turadi (reports/loading.tsx), şuning uçun yorliq almaşganda tepa qism qimirlamaydi. `children`: şu hisobotning filtri.
 */
export async function ReportHeader({ exportHref, exportLabel, newTab, children }: { exportHref?: string; exportLabel?: string; newTab?: boolean; children?: ReactNode }) {
  const t = await getTranslations();
  return (
    <PageHeader
      title={t("nav.reports")}
      actions={exportHref && exportLabel && <ExportButton href={exportHref} label={exportLabel} newTab={newTab} />}
      tools={
        <>
          <ReportsTabs
            labels={{
              nav: t("nav.reports"),
              weekly: t("staffX.weeklyBrief.tabWeekly"),
              standup: t("staffX.weeklyBrief.tabStandup"),
              slippage: t("staffX.weeklyBrief.tabSlippage"),
              ministry: t("staffX.weeklyBrief.tabMinistry"),
            }}
          />
          {children && <div className="mt-2 w-full">{children}</div>}
        </>
      }
    />
  );
}
