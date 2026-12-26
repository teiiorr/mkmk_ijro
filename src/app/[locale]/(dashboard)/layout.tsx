import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { isOwner } from "@/lib/permissions/owner";
import { isMaintenanceOn } from "@/lib/maintenance";
import { InlineScript } from "@/components/inline-script";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/nav/Sidebar";
import { NavProvider } from "@/components/layout/nav/NavProvider";
import { MobileNav } from "@/components/layout/nav/MobileNav";
import { STAFF_ADMIN } from "@/components/layout/nav/staff-nav";
import { isAllowed } from "@/components/layout/nav/resolve";
import type { NavViewer } from "@/components/layout/nav/types";
import { AppFooter } from "@/components/layout/app-footer";
import { SessionProvider } from "next-auth/react";
import { RouteProgress } from "@/components/layout/route-progress";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { getReviewQueueCount } from "@/server/queries/stages";
import { canViewContractorChats, isContractorManager } from "@/lib/permissions/contractors";
import { canSeeMoney } from "@/lib/permissions/money";
import { canSeeEmployees } from "@/lib/permissions/employees";
import { canViewWeeklyBrief } from "@/lib/reports/weekly-brief-core";
import { installMoneyPrivacy } from "@/lib/privacy/money-privacy";

// Egasi uçun: maxfiy rejim yoqilgan bölsa summalar sahifa çizilişidan oldin yashiriladi.
const PRIVACY_SCRIPT = `(${installMoneyPrivacy.toString()})(window);`;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.position === "kontragent") redirect("/contractor/dashboard");
  const owner = isOwner(session.user.email);
  // Texnik rejim yoqilgan boʻlsa — egadan boshqa hamma texnik sahifaga yoʻnaltiriladi.
  if (!owner && (await isMaintenanceOn())) redirect("/texnik");
  const [me] = await db.select({ avatarUrl: users.avatarUrl }).from(users).where(eq(users.id, session.user.id)).limit(1);
  // Studiyalar bölimini kim köradi (boşqaruvçilar + egasi ruxsat bergan xodimlar) va kim boşqaradi.
  const showContractors = await canViewContractorChats(session.user);
  // "Sizni kutmoqda" — körib çiqiş kutayotgan bosqiçlar soni; faqat boşqara oladiganlar amal qiladi.
  const reviewCount = isContractorManager(session.user) ? await getReviewQueueCount() : 0;

  // Navigatsiya: rol/flag tekshiruvlari bir marta.
  const money = await canSeeMoney({ id: session.user.id, email: session.user.email });
  const viewer: NavViewer = {
    position: session.user.position,
    isOwner: owner,
    flags: {
      contractors: showContractors,
      money,
      reports: canViewWeeklyBrief(session.user.position, owner),
      employees: canSeeEmployees(session.user),
    },
  };
  const t = await getTranslations();
  const menuLinks = STAFF_ADMIN.filter((i) => isAllowed(i.rule, viewer)).map((i) => ({
    key: i.key,
    href: i.href,
    label: t(i.labelKey as "nav.employees"),
  }));

  return (
    <SessionProvider>
      {owner && <InlineScript code={PRIVACY_SCRIPT} />}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-[var(--radius-control)] focus:bg-[var(--tint)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-tint"
      >
        {t("common.skipToContent")}
      </a>
      <RouteProgress />
      {/* overflow-x-clip: hujjat kengligi ekrandan oshmaydi (iOS'da body clip yetarli emas), sticky buzilmaydi. */}
      <div className="app-shell">
        <Header portal="staff" userName={session.user.fullName} avatarUrl={me?.avatarUrl} menuLinks={menuLinks} privacyToggle={owner} />
        <NavProvider viewer={viewer} badges={{ reviewQueue: reviewCount }}>
          <div className="flex flex-1 max-w-[1500px] w-full mx-auto">
            <Sidebar />
            <main id="main" tabIndex={-1} className="flex min-w-0 flex-1 flex-col px-4 py-5 focus:outline-none sm:py-6 md:px-6 md:py-8 lg:px-8">
              <div data-page className="flex-1">{children}</div>
              <AppFooter />
            </main>
          </div>
          <MobileNav />
        </NavProvider>
      </div>
    </SessionProvider>
  );
}
