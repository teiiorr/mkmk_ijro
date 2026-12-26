"use client";
import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconCash, IconCheck, IconChevronLeft, IconChevronRight, IconFileInvoice } from "@tabler/icons-react";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/empty-state";
import { MoneyBar } from "@/components/projects/money-bar";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Line } from "@/components/ui-biib/Line";
import { Status } from "@/components/ui-biib/Status";
import { formatDate } from "@/lib/dates";
import { moneyText } from "@/lib/money-text";
import { cn } from "@/lib/utils";
import { setStagePaymentStatus } from "@/server/actions/stages";
import type { CurrencyTotal, RegisterRow } from "@/server/queries/finance";
import { RegisterFiltersBar } from "./register-filters";
import { formatMoney } from "./format";

type Opt = { id: string; name: string };

export type RegisterTableProps = {
  rows: RegisterRow[];
  total: number;
  page: number;
  pageSize: number;
  totals: CurrencyTotal[];
  /** canEditMoney — "Toʻlandi" tugmasi faqat shunda koʻrinadi (server action ham qayta tekshiradi). */
  canEdit: boolean;
  studios: Opt[];
  projects: (Opt & { studioId: string | null })[];
  types: Opt[];
};

function MarkPaidButton({ paymentId }: { paymentId: string }) {
  const t = useTranslations("staffX.paymentsRegister");
  const tc = useTranslations("common");
  const router = useRouter();
  const [pending, start] = useTransition();

  function onClick() {
    start(async () => {
      try {
        await setStagePaymentStatus(paymentId, "paid");
        toast.success(t("markedPaid"));
        router.refresh();
      } catch {
        toast.error(tc("error"));
      }
    });
  }

  return (
    <Button variant="glass" size="40" icon={IconCheck} onClick={onClick} loading={pending}>
      {t("markPaid")}
    </Button>
  );
}

function StatusChip({ status }: { status: string }) {
  const t = useTranslations("staffX.paymentsRegister");
  const paid = status === "paid";
  return <Status tone={paid ? "success" : "warning"}>{paid ? t("paid") : t("pending")}</Status>;
}

/** Barça loyihalar böyiça tölovlar: filtrlar, valyuta kesimida jami, telefonda qatorlar, keng ekranda jadval. */
export function RegisterTable({ rows, total, page, pageSize, totals, canEdit, studios, projects, types }: RegisterTableProps) {
  const t = useTranslations("staffX.paymentsRegister");
  const tr = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [navigating, startNav] = useTransition();

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const firstIdx = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastIdx = Math.min(total, page * pageSize);

  function goTo(p: number) {
    const next = new URLSearchParams(params.toString());
    if (p <= 1) next.delete("page");
    else next.set("page", String(p));
    const qs = next.toString();
    startNav(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: true }));
  }

  // Tölangan, lekin sanasi nomaʼlum yozuv kiritilgan kunini tölov sanasi qilib körsatmaymiz.
  const dateOf = (r: RegisterRow) => {
    const day = r.paymentDate ? `${r.paymentDate}T12:00:00+05:00` : (r.paidAt ?? (r.status === "paid" ? null : r.createdAt));
    return day ? formatDate(day, locale) : t("dateUnknown");
  };
  const contract = (r: RegisterRow) => r.contractNumber && `${t("contract")} ${r.contractNumber}`;
  const stageHref = (r: RegisterRow) => `/projects/${r.projectId}/stages/${r.stageId}`;
  // Bir tölovning fakturalari bir neça bölişi mumkin: har biri alohida havola.
  const invoices = (r: RegisterRow) =>
    r.invoices.map((inv) => (
      <a key={inv.id} href={inv.url} target="_blank" rel="noopener noreferrer" className="link flex min-h-11 min-w-0 items-center gap-2">
        <IconFileInvoice className="size-5 shrink-0" stroke={1.75} aria-hidden />
        <Line>{inv.name || tr("projects.stagePayments.invoice")}</Line>
      </a>
    ));

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <RegisterFiltersBar studios={studios} projects={projects} types={types} />

      {/* Valyutalar heç qaçon qöşilmaydi: har biri alohida karta. */}
      {totals.map((tot) => (
        <Card key={tot.currency}>
          <MoneyBar
            share={tot.paid + tot.pending > 0 ? (tot.paid / (tot.paid + tot.pending)) * 100 : 0}
            left={{ label: t("paid"), value: moneyText(tr, tot.paid, tot.currency) }}
            right={{ label: t("pending"), value: moneyText(tr, tot.pending, tot.currency) }}
          />
        </Card>
      ))}

      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={IconCash} title={t("empty")} />
        </Card>
      ) : (
        <div className={cn("transition-opacity", navigating && "opacity-60")}>
          <Card className="xl:hidden">
            <ul className="-my-2 divide-y divide-[var(--line)]">
              {rows.map((r) => {
                const about = [r.stageName, r.studioName, dateOf(r), contract(r), r.plannedAmount != null && `${t("planned")}: ${moneyText(tr, r.plannedAmount, r.projectCurrency)}`, r.createdByName && `${t("createdBy")}: ${r.createdByName}`, r.note].filter(Boolean).join(", ");
                return (
                  <li key={r.paymentId} className="py-2.5">
                    <Link href={stageHref(r)} className="block">
                      <span className="flex items-center justify-between gap-3">
                        <Line still className="font-semibold text-[var(--ink)]">{r.projectName}</Line>
                        <span className="shrink-0 font-semibold tabular-nums text-[var(--ink)]">{moneyText(tr, r.amount, r.currency)}</span>
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-3">
                        <Line className="text-[var(--ink-3)]">{about}</Line>
                        <span className="shrink-0"><StatusChip status={r.status} /></span>
                      </span>
                    </Link>
                    {invoices(r)}
                    {canEdit && r.status !== "paid" && <div className="mt-2 flex justify-end"><MarkPaidButton paymentId={r.paymentId} /></div>}
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card bare className="overflow-hidden max-xl:hidden">
            <table className="data-table">
              <colgroup>
                <col className="w-[22%]" />
                <col className="w-[22%]" />
                <col className="w-[12%]" />
                <col className="w-[17%]" />
                <col className="w-[13%]" />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th>{t("project")}</th>
                  <th>{t("stage")}</th>
                  <th>{t("date")}</th>
                  <th className="num">{t("amount")}</th>
                  <th>{t("status")}</th>
                  <th>{t("note")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.paymentId}>
                    <td>
                      <Link href={`/projects/${r.projectId}`}>
                        <Line still className="font-semibold text-[var(--ink)]">{r.projectName}</Line>
                        <Line className="t-small text-[var(--ink-3)]">{r.studioName ?? tr("projects.contractor.none")}</Line>
                      </Link>
                    </td>
                    <td>
                      <Link href={stageHref(r)}>
                        <Line className="text-[var(--ink)]">{r.stageName}</Line>
                        <Line className="t-small text-[var(--ink-3)]">{contract(r)}</Line>
                      </Link>
                    </td>
                    <td><Line className="tabular-nums text-[var(--ink-2)]">{dateOf(r)}</Line></td>
                    <td className="num">
                      <span className="font-semibold text-[var(--ink)]">{formatMoney(r.amount, r.currency)}</span>
                      {r.plannedAmount != null && <Line className="t-small text-[var(--ink-3)]">{`${t("planned")}: ${formatMoney(r.plannedAmount, r.projectCurrency)}`}</Line>}
                    </td>
                    <td><StatusChip status={r.status} /></td>
                    <td>
                      <Line className="text-[var(--ink-2)]">{[r.note, r.createdByName].filter(Boolean).join(", ")}</Line>
                      {invoices(r)}
                      {canEdit && r.status !== "paid" && <div className="mt-2 flex justify-end"><MarkPaidButton paymentId={r.paymentId} /></div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between gap-3">
          <Button variant="glass" icon={IconChevronLeft} iconOnly aria-label={t("prev")} disabled={page <= 1 || navigating} onClick={() => goTo(page - 1)} />
          <span className="tabular-nums text-[var(--ink-2)]">{t("showing", { from: firstIdx, to: lastIdx, total })}</span>
          <Button variant="glass" icon={IconChevronRight} iconOnly aria-label={t("next")} disabled={page >= pages || navigating} onClick={() => goTo(page + 1)} />
        </div>
      )}
    </div>
  );
}
