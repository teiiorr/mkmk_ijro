import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { IconCheck, IconHistory, IconServer, IconX } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { AuditRows } from "@/components/owner/audit-rows";
import { MaintenanceToggle } from "@/components/owner/maintenance-toggle";
import { PasswordReset } from "@/components/owner/password-reset";
import { PermissionsManager } from "@/components/owner/permissions-manager";
import { Card } from "@/components/ui-biib/Card";
import { Disclosure } from "@/components/ui-biib/Disclosure";
import { FactList } from "@/components/ui-biib/FactList";
import { Line } from "@/components/ui-biib/Line";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Section } from "@/components/ui-biib/Section";
import { Stats } from "@/components/ui-biib/Stats";
import { formatDateTime } from "@/lib/dates";
import { isMaintenanceOn } from "@/lib/maintenance";
import { moneyText } from "@/lib/money-text";
import { localizeName } from "@/lib/names";
import { listAllGrants, MANAGED_CAPABILITIES } from "@/lib/permissions/grants";
import { isOwner } from "@/lib/permissions/owner";
import { requireUser } from "@/lib/session";
import { auditSubjects, listAudit } from "@/server/queries/audit";
import { listEmployees } from "@/server/queries/employees";
import { getSystemInfo, getSystemStats, listPasswordResetTargets } from "@/server/queries/owner";

export const dynamic = "force-dynamic";

function uptime(sec: number): string {
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  return [d ? `${d}d` : "", h ? `${h}h` : "", `${m}m`].filter(Boolean).join(" ");
}

export default async function OwnerPage() {
  const user = await requireUser();
  if (!isOwner(user.email)) redirect("/dashboard");
  const [t, locale, maintenanceOn, stats, logs, sys, staff, grants, accounts] = await Promise.all([
    getTranslations(),
    getLocale(),
    isMaintenanceOn(),
    getSystemStats(),
    listAudit({}, 8),
    getSystemInfo(),
    listEmployees({ status: "active" }),
    listAllGrants(),
    listPasswordResetTargets(),
  ]);
  const subjects = await auditSubjects(logs);
  const role = (position: string) => t(`positions.${position}` as "positions.direktor");
  const count = (n: number) => n.toLocaleString("ru-RU");
  const active = (n: number) => `${count(n)} ${t("owner.stats.activeSuffix")}`;

  return (
    <div>
      <PageHeader title={t("owner.title")} subtitle={`${localizeName(user.fullName, locale)}, ${t("dashboard.ownerRole")}`} />

      <div className="flex min-w-0 flex-col gap-8">
        <Stats
          items={[
            { label: t("owner.stats.users"), value: count(stats.users), note: active(stats.activeUsers) },
            { label: t("owner.stats.projects"), value: count(stats.projects), note: active(stats.activeProjects) },
            { label: t("owner.stats.companies"), value: count(stats.companies) },
            { label: t("owner.stats.departments"), value: count(stats.departments) },
            { label: t("owner.stats.stages"), value: count(stats.stages) },
            { label: t("owner.stats.tasks"), value: count(stats.tasks) },
            { label: t("owner.stats.documents"), value: count(stats.documents) },
            { label: t("owner.stats.notifications"), value: count(stats.notifications) },
            { label: t("owner.stats.paid"), value: moneyText(t, stats.paid), tone: "success" },
            { label: t("owner.stats.pending"), value: moneyText(t, stats.pending) },
          ]}
        />

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start">
          <div className="flex min-w-0 flex-col gap-8">
            <Section title={t("owner.permissions.title")}>
              <Card>
                <PermissionsManager
                  people={staff.rows.map((e) => ({
                    id: e.id,
                    fullName: localizeName(e.fullName, locale),
                    avatarUrl: e.avatarUrl,
                    role: [e.positionTitle ?? role(e.position), e.departmentName].filter(Boolean).join(", "),
                  }))}
                  grants={grants}
                  capabilities={MANAGED_CAPABILITIES.map((key) => ({
                    key,
                    label: t(`owner.permissions.caps.${key.replace(/\./g, "_")}` as "owner.permissions.caps.projects_edit"),
                  }))}
                />
              </Card>
            </Section>
            <Section title={t("owner.passwordReset.title")}>
              <Card>
                {/* Egasining öz paroli Sozlamalarda almaştiriladi. */}
                <PasswordReset
                  accounts={accounts
                    .filter((a) => a.id !== user.id)
                    .map((a) => ({ id: a.id, fullName: localizeName(a.fullName, locale), email: a.email, avatarUrl: a.avatarUrl, role: role(a.position) }))}
                />
              </Card>
            </Section>
            <Section title={t("owner.maintenance.title")}>
              <Card><MaintenanceToggle initialOn={maintenanceOn} /></Card>
            </Section>
          </div>

          <Section title={t("owner.logs.title")} seeAllHref="/audit-log" seeAllLabel={t("common.all")}>
            <Card>{logs.length === 0 ? <EmptyState compact icon={IconHistory} title={t("audit.empty")} /> : <AuditRows rows={logs} subjects={subjects} />}</Card>
          </Section>
        </div>

        <Disclosure title={t("owner.system.title")} icon={IconServer}>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <Block title={t("owner.system.runtime")}>
              <FactList
                items={[
                  { term: t("owner.system.appVersion"), value: sys.runtime.appVersion },
                  { term: "Node", value: sys.runtime.node },
                  { term: "NODE_ENV", value: sys.runtime.nodeEnv },
                  { term: t("owner.system.uptime"), value: uptime(sys.runtime.uptimeSec) },
                  { term: t("owner.system.platform"), value: sys.runtime.platform },
                  { term: "CPU", value: String(sys.runtime.cpus) },
                  { term: t("owner.system.memory"), value: `${sys.runtime.rssMb} / ${sys.runtime.totalMemMb} MB` },
                  { term: "Load avg", value: sys.runtime.loadavg },
                ]}
              />
            </Block>
            <Block title={t("owner.system.database")}>
              <FactList
                items={[
                  { term: t("owner.stats.dbSize"), value: stats.dbSize },
                  { term: t("owner.system.connections"), value: String(sys.connections) },
                  ...sys.tables.map((table) => ({ term: table.name, value: table.size })),
                ]}
              />
            </Block>
            <Block title={t("owner.system.backup")}>
              {sys.backup.ok && sys.backup.latest ? (
                <FactList
                  items={[
                    { term: t("owner.system.backupLatest"), value: formatDateTime(sys.backup.latest.mtime, locale) },
                    { term: t("owner.system.backupSize"), value: `${sys.backup.latest.sizeMb} MB` },
                    { term: t("owner.system.backupCount"), value: String(sys.backup.count) },
                    { term: t("owner.system.backupTotal"), value: `${sys.backup.totalMb} MB` },
                  ]}
                />
              ) : (
                <p className="text-[var(--ink-3)]">{t(sys.backup.ok ? "owner.system.backupNone" : "owner.system.backupUnavailable")}</p>
              )}
            </Block>
            <Block title={t("owner.system.env")}>
              {sys.env.safe.length > 0 && <FactList items={sys.env.safe.map((e) => ({ term: e.k, value: e.v }))} />}
              <ul className="mt-4 flex flex-col gap-2" aria-label={t("owner.system.secrets")}>
                {sys.env.secret.map((e) => (
                  <li key={e.k} className="flex items-center gap-2">
                    {e.set ? <IconCheck className="size-5 shrink-0 text-[var(--success)]" aria-hidden /> : <IconX className="size-5 shrink-0 text-[var(--danger)]" aria-hidden />}
                    <Line className="t-small text-[var(--ink-2)]">{e.k}</Line>
                  </li>
                ))}
              </ul>
            </Block>
          </div>
        </Disclosure>
      </div>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0">
      <h3 className="t-h3 mb-3 text-[var(--ink)]">{title}</h3>
      {children}
    </section>
  );
}
