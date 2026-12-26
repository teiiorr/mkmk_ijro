import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { IconHistory } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { AuditRows } from "@/components/owner/audit-rows";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { ExportButton } from "@/components/ui-biib/ExportButton";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Section } from "@/components/ui-biib/Section";
import { Segmented } from "@/components/ui-biib/Segmented";
import { auth } from "@/lib/auth";
import { dayTitle, groupByDay } from "@/lib/dates";
import { loadMoreHref, parseTake, sliceWindow } from "@/lib/pagination";
import { isOwner } from "@/lib/permissions/owner";
import { AUDIT_VIEWS, auditSubjects, isAuditView, listAudit } from "@/server/queries/audit";

export default async function AuditLogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!isOwner(session.user.email)) redirect("/dashboard");
  const [t, locale, sp] = await Promise.all([getTranslations(), getLocale(), searchParams]);
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : null);
  const view = isAuditView(sp.view) ? sp.view : "all";

  // Bitta ortiq qator soʻraladi: «yana bor»ligi shundan bilinadi.
  const take = parseTake(sp.take);
  const { items: rows, hasMore } = sliceWindow(
    await listAudit(
      { userId: get("userId"), action: get("action"), entityType: get("entityType"), from: get("from"), to: get("to"), search: get("q"), view },
      take + 1,
    ),
    take,
  );
  const subjects = await auditSubjects(rows);
  const words = { today: t("common.today"), yesterday: t("common.yesterday") };
  const query = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && e[0] !== "take")).toString();

  return (
    <div>
      <PageHeader
        title={t("audit.pageTitle")}
        actions={<ExportButton href={`/api/export/audit${query && `?${query}`}`} label="Excel" />}
        tools={
          <Segmented
            label={t("audit.pageTitle")}
            items={AUDIT_VIEWS.map((v) => ({ href: v === "all" ? "/audit-log" : `/audit-log?view=${v}`, label: t(`audit.views.${v}`), active: v === view }))}
          />
        }
      />
      {rows.length === 0 ? (
        <Card><EmptyState icon={IconHistory} title={t("audit.empty")} /></Card>
      ) : (
        <div className="flex min-w-0 flex-col gap-8">
          {groupByDay(rows, (r) => r.createdAt).map(([day, list]) => (
            <Section key={day} title={dayTitle(day, words, locale)}>
              <Card><AuditRows rows={list} subjects={subjects} /></Card>
            </Section>
          ))}
        </div>
      )}
      {hasMore && (
        <div className="flex justify-end pt-4">
          <Button asChild variant="glass"><a href={loadMoreHref(sp, take)}>{t("common.loadMore")}</a></Button>
        </div>
      )}
    </div>
  );
}
