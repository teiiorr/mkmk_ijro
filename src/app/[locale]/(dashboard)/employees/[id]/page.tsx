import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { sql } from "drizzle-orm";
import {
  IconBrandTelegram, IconBriefcase, IconBuilding, IconCalendar, IconCalendarOff, IconHash, IconHistory, IconMail, IconPhone,
} from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { DocumentsTab } from "@/components/hr/documents-tab";
import { EmployeeMenu } from "@/components/hr/employee-menu";
import { ProfileForm } from "@/components/hr/profile-form";
import { InfoRow } from "@/components/projects/info-row";
import { Card } from "@/components/ui-biib/Card";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { IconTile, Row, Rows, RowText } from "@/components/ui-biib/Rows";
import { Section } from "@/components/ui-biib/Section";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { BackButton } from "@/components/ui/back-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserAvatar } from "@/components/ui/user-avatar";
import { auth } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { departments as deptsTable, users as usersTable } from "@/lib/db/schema";
import { EMPLOYEE_STATUS_TONE } from "@/lib/employees/status-tone";
import { localizeName } from "@/lib/names";
import { can } from "@/lib/permissions/capabilities";
import { canSeeEmployees } from "@/lib/permissions/employees";
import { phoneLinks } from "@/lib/phones";
import { getContactCard } from "@/server/queries/directory";
import { getEmployee, listEmployeeDocuments, listEmployeeLeaves, listPositionHistory } from "@/server/queries/employees";

const LEAVE_TONE: Record<string, StatusTone> = { approved: "success", rejected: "danger", pending: "warning" };

export default async function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!canSeeEmployees(session.user)) redirect("/dashboard");

  const { id } = await params;
  const data = await getEmployee(id);
  if (!data) notFound();
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);

  // Maxfiylik: hujjatlar, tarix va taʼtillar faqat HR rollari yoki xodimning oʻziga.
  const { user, department } = data;
  const isSelf = user.id === session.user.id;
  const isHr = can(session.user.position, "hr.documents");
  const canSeePrivate = isHr || isSelf;
  const canChangePosition = can(session.user.position, "users.assign_position");
  const [docs, history, leaves, card, deptOptions, managers] = await Promise.all([
    canSeePrivate ? listEmployeeDocuments(id) : [],
    canSeePrivate ? listPositionHistory(id) : [],
    canSeePrivate ? listEmployeeLeaves(id) : [],
    getContactCard(id),
    canChangePosition ? db.select({ id: deptsTable.id, name: deptsTable.name }).from(deptsTable).orderBy(deptsTable.name) : [],
    canChangePosition
      ? db
          .select({ id: usersTable.id, fullName: usersTable.fullName })
          .from(usersTable)
          .where(sql`${usersTable.position} in ('direktor','orinbosar','koordinator','bolim_boshligi','bosh_mutaxassis','yetakchi_mutaxassis') AND ${usersTable.status} = 'active' AND ${usersTable.hidden} = false`)
          .orderBy(usersTable.fullName)
      : [],
  ]);
  // Mobil raqam boshqa xodimlarga faqat kontakt kartada show_mobile yoqilgan boʻlsa koʻrinadi.
  const mobiles = canSeePrivate || card?.showMobile ? phoneLinks(user.phone) : [];
  const name = localizeName(user.fullName, locale);
  const role = (position: string) => t(`positions.${position}` as "positions.direktor");

  return (
    <div>
      <PageHeader
        back={<BackButton fallbackHref="/employees" />}
        media={<UserAvatar name={name} avatarUrl={user.avatarUrl} size="md" />}
        title={name}
        subtitle={[user.positionTitle ?? role(user.position), department?.name].filter(Boolean).join(", ")}
        status={<Status tone={EMPLOYEE_STATUS_TONE[user.status]}>{t(`status.${user.status}`)}</Status>}
        actions={
          (isHr || isSelf) && (
            <EmployeeMenu
              userId={user.id}
              archived={user.status === "archived"}
              canManage={isHr}
              position={canChangePosition ? { currentPosition: user.position, currentPositionTitle: user.positionTitle, currentDepartmentId: user.departmentId, departments: deptOptions, managers } : undefined}
            />
          )
        }
      />

      <Tabs defaultValue="main">
        {canSeePrivate && (
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="main">{t("employees.tabs.main")}</TabsTrigger>
            <TabsTrigger value="docs">{t("employees.tabs.documents")}</TabsTrigger>
            <TabsTrigger value="history">{t("employees.tabs.history")}</TabsTrigger>
            <TabsTrigger value="leaves">{t("employees.tabs.leaves")}</TabsTrigger>
          </TabsList>
        )}

        <TabsContent value="main" className="flex flex-col gap-8">
          <Card bare className="overflow-hidden px-4 sm:px-5">
            <ul className="split-list">
              {mobiles.map((p) => <InfoRow key={p.href} icon={IconPhone} label={t("staffX.staffDirectory.mobile")} value={p.label} href={p.href} />)}
              {phoneLinks(card?.workPhone).map((p) => <InfoRow key={p.href} icon={IconPhone} label={t("staffX.staffDirectory.workPhone")} value={p.label} href={p.href} />)}
              <InfoRow icon={IconMail} label={t("common.email")} value={user.email} href={`mailto:${user.email}`} />
              {card?.telegramUsername && <InfoRow icon={IconBrandTelegram} label={t("staffX.staffDirectory.telegram")} value={`@${card.telegramUsername}`} href={`https://t.me/${card.telegramUsername}`} newTab />}
              {card?.internalExt && <InfoRow icon={IconHash} label={t("staffX.staffDirectory.internalExt")} value={card.internalExt} />}
              {card?.room && <InfoRow icon={IconBuilding} label={t("staffX.staffDirectory.room")} value={card.room} />}
              {user.hireDate && <InfoRow icon={IconCalendar} label={t("employees.table.hireDate")} value={formatDate(user.hireDate, locale)} />}
            </ul>
            {(card?.bio || (card?.skills.length ?? 0) > 0) && (
              <div className="flex flex-col gap-2 border-t border-[var(--line)] py-4 text-[var(--ink-2)]">
                {card?.bio && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{card.bio}</p>}
                {card && card.skills.length > 0 && <p>{`${t("staffX.staffDirectory.skills")}: ${card.skills.join(", ")}`}</p>}
              </div>
            )}
          </Card>
          {isHr && (
            <Section title={t("employees.profile.sectionTitle")}>
              <Card><ProfileForm userId={user.id} profile={data.profile} /></Card>
            </Section>
          )}
        </TabsContent>

        {canSeePrivate && (
          <>
            <TabsContent value="docs">
              <Card><DocumentsTab userId={user.id} documents={docs} canEdit={isHr} /></Card>
            </TabsContent>

            <TabsContent value="history">
              <Card>
                {history.length === 0 ? (
                  <EmptyState compact icon={IconHistory} title={t("employees.history.noHistory")} />
                ) : (
                  <Rows>
                    {history.map((h) => (
                      <Row key={h.id}>
                        <IconTile icon={IconBriefcase} />
                        <RowText
                          title={h.oldPosition && h.oldPosition !== h.newPosition ? `${role(h.oldPosition)} → ${role(h.newPosition)}` : role(h.newPosition)}
                          sub={[formatDate(h.changeDate, locale), h.reason].filter(Boolean).join(", ")}
                        />
                      </Row>
                    ))}
                  </Rows>
                )}
              </Card>
            </TabsContent>

            <TabsContent value="leaves">
              <Card>
                {leaves.length === 0 ? (
                  <EmptyState compact icon={IconCalendarOff} title={t("leaves.none")} />
                ) : (
                  <Rows>
                    {leaves.map((l) => (
                      <Row key={l.id}>
                        <IconTile icon={IconCalendarOff} />
                        <RowText
                          title={t(`leaves.types.${l.type}` as "leaves.types.vacation")}
                          sub={`${formatDate(l.startDate, locale)} – ${formatDate(l.endDate, locale)}`}
                          status={<Status tone={LEAVE_TONE[l.status] ?? "warning"}>{t(`status.${l.status}` as "status.active")}</Status>}
                        />
                      </Row>
                    ))}
                  </Rows>
                )}
              </Card>
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
}
