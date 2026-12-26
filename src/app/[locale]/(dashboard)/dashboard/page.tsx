import { Suspense } from "react";
import { auth } from "@/lib/auth";
import { getTranslations, getLocale } from "next-intl/server";
import { db } from "@/lib/db";
import { users, departments } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { localizeName } from "@/lib/names";
import { isOwner } from "@/lib/permissions/owner";
import { canSeeMoney } from "@/lib/permissions/money";
import { UserAvatar } from "@/components/ui/user-avatar";
import { EscalationsWidget } from "@/components/dashboards/escalations";
import { PaymentsDueWidget } from "@/components/dashboards/payments-due";
import { PaymentsSummary } from "@/components/dashboards/payments-summary";
import { ProjectStatusBoard } from "@/components/dashboards/project-status-board";
import { ProjectsOverview } from "@/components/dashboards/projects-overview";
import { StandupWidget } from "@/components/dashboards/standup-widget";
import { Line } from "@/components/ui-biib/Line";

const MANAGERS = ["direktor", "orinbosar", "koordinator", "bolim_boshligi"];

/** Bosh sahifa: loyihalar holati, kunlik hisobot va (huquqi borlarga) toʻlovlar. */
export default async function DashboardPage() {
  const session = await auth();
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const user = session!.user;
  const owner = isOwner(user.email);

  const [[meRow], seesMoney] = await Promise.all([
    db
      .select({ positionTitle: users.positionTitle, deptName: departments.name, avatarUrl: users.avatarUrl })
      .from(users)
      .leftJoin(departments, eq(departments.id, users.departmentId))
      .where(eq(users.id, user.id))
      .limit(1),
    canSeeMoney(user),
  ]);
  const fullName = localizeName(user.fullName, locale);
  const roleText = owner
    ? t("dashboard.ownerRole")
    : (meRow?.positionTitle ?? t(`positions.${user.position}` as "positions.direktor"));
  const subline = [meRow?.deptName, roleText].filter(Boolean).join(", ");
  // Rahbarlar va moliya boʻlimi jami summalarni koʻradi; toʻlovlar reestriga havola faqat pul huquqi borlarga.
  const showPayments =
    seesMoney || user.position === "direktor" || user.position === "bolim_boshligi" || /moliya/i.test(meRow?.deptName ?? "");

  return (
    <div className="flex flex-col gap-8 lg:gap-12">
      <header className="flex min-w-0 items-center gap-3">
        <UserAvatar name={fullName} avatarUrl={meRow?.avatarUrl} size="md" />
        <div className="min-w-0">
          <Line still as="h1" className="t-h2">{fullName}</Line>
          {subline && <Line className="text-[var(--ink-2)]">{subline}</Line>}
        </div>
      </header>

      {/* Asosiy blok birinchi boʻyoqdayoq joyida turadi: keyin kelib, sahifani pastga surmaydi. */}
      <ProjectStatusBoard />

      {MANAGERS.includes(user.position) && (
        <Suspense fallback={null}>
          <EscalationsWidget />
        </Suspense>
      )}

      <ProjectsOverview />

      <StandupWidget userId={user.id} />

      {showPayments && (
        <Suspense fallback={null}>
          <PaymentsSummary registerLink={seesMoney} />
          <PaymentsDueWidget registerLink={seesMoney} />
        </Suspense>
      )}
    </div>
  );
}
