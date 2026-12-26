import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { IconPlus, IconUsers } from "@tabler/icons-react";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/empty-state";
import { EmployeesFilters } from "@/components/hr/employees-filters";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { ExportButton } from "@/components/ui-biib/ExportButton";
import { Line } from "@/components/ui-biib/Line";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Row, Rows, RowText } from "@/components/ui-biib/Rows";
import { Status } from "@/components/ui-biib/Status";
import { UserAvatar } from "@/components/ui/user-avatar";
import { auth } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import type { Position, UserStatus } from "@/lib/db/schema";
import { EMPLOYEE_STATUS_TONE } from "@/lib/employees/status-tone";
import { localizeName } from "@/lib/names";
import { loadMoreHref, parseTake } from "@/lib/pagination";
import { can } from "@/lib/permissions/capabilities";
import { canSeeEmployees } from "@/lib/permissions/employees";
import { listDepartments } from "@/server/queries/departments";
import { listEmployees } from "@/server/queries/employees";

export default async function EmployeesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  // Xodimlar bölimi canSeeEmployees qoidasi böyiça oçiladi.
  if (!canSeeEmployees(session.user)) redirect("/dashboard");
  const [t, locale, sp] = await Promise.all([getTranslations(), getLocale(), searchParams]);
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);

  // `total` töliq sonni beradi: «yana bor»ligi şundan bilinadi.
  const take = parseTake(sp.take);
  const [{ rows, total }, departments] = await Promise.all([
    listEmployees({
      search: get("q"),
      departmentId: get("departmentId") ?? null,
      position: (get("position") as Position | undefined) ?? null,
      status: (get("status") as UserStatus | undefined) ?? null,
      limit: take,
    }),
    listDepartments(),
  ]);

  const exported = new URLSearchParams();
  for (const key of ["q", "departmentId", "position", "status"]) {
    const value = get(key);
    if (value) exported.set(key, value);
  }
  const people = rows.map((r) => ({
    ...r,
    name: localizeName(r.fullName, locale),
    role: r.positionTitle ?? t(`positions.${r.position}`),
    state: <Status tone={EMPLOYEE_STATUS_TONE[r.status]}>{t(`status.${r.status}`)}</Status>,
  }));

  return (
    <div>
      <PageHeader
        title={t("nav.employees")}
        subtitle={t("staffX.staffDirectory.members", { count: total })}
        actions={
          <>
            <ExportButton href={`/api/export/employees?${exported}`} label="Excel" />
            {can(session.user.position, "employees.create") && (
              <Button asChild icon={IconPlus} className="btn-compact">
                <Link href="/employees/new"><span className="btn-text">{t("employees.addBtn")}</span></Link>
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-5">
        <EmployeesFilters departments={departments.map((d) => ({ id: d.id, name: d.name }))} />

        {people.length === 0 ? (
          <Card><EmptyState icon={IconUsers} title={t("employees.empty")} /></Card>
        ) : (
          <>
            <Card className="xl:hidden">
              <Rows>
                {people.map((r) => (
                  <Row key={r.id} href={`/employees/${r.id}`}>
                    <UserAvatar name={r.name} avatarUrl={r.avatarUrl} size="sm" clickable={false} />
                    <RowText title={r.name} sub={[r.role, r.departmentName].filter(Boolean).join(", ")} status={r.status !== "active" && r.state} />
                  </Row>
                ))}
              </Rows>
            </Card>

            <Card bare className="overflow-hidden max-xl:hidden">
              <table className="data-table">
                <colgroup>
                  <col className="w-[24%]" />
                  <col className="w-[20%]" />
                  <col className="w-[18%]" />
                  <col className="w-[18%]" />
                  <col className="w-[10%]" />
                  <col />
                </colgroup>
                <thead>
                  <tr>
                    <th>{t("employees.table.name")}</th>
                    <th>{t("employees.table.position")}</th>
                    <th>{t("employees.table.department")}</th>
                    <th>{t("employees.table.email")}</th>
                    <th>{t("employees.table.hireDate")}</th>
                    <th className="num">{t("employees.table.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {people.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link href={`/employees/${r.id}`} className="flex min-w-0 items-center gap-3">
                          <UserAvatar name={r.name} avatarUrl={r.avatarUrl} size="sm" clickable={false} />
                          <Line still className="font-semibold text-[var(--ink)]">{r.name}</Line>
                        </Link>
                      </td>
                      <td><Line className="text-[var(--ink-2)]">{r.role}</Line></td>
                      <td><Line className="text-[var(--ink-2)]">{r.departmentName}</Line></td>
                      <td><Line className="text-[var(--ink-3)]">{r.email}</Line></td>
                      <td><Line className="tabular-nums text-[var(--ink-2)]">{r.hireDate && formatDate(r.hireDate, locale)}</Line></td>
                      <td className="num">{r.state}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </>
        )}

        {total > take && (
          <div className="flex justify-end">
            <Button asChild variant="glass"><a href={loadMoreHref(sp, take)}>{t("common.loadMore")}</a></Button>
          </div>
        )}
      </div>
    </div>
  );
}
