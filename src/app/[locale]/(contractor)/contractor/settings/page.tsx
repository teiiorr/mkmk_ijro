import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { notificationSettings, users } from "@/lib/db/schema";
import { DeveloperCard } from "@/components/settings/developer-card";
import { LookSection, NotificationsSection, SecuritySections } from "@/components/settings/settings-sections";
import { PageHeader } from "@/components/ui-biib/PageHeader";

export const dynamic = "force-dynamic";

/** Studiya sozlamalari: til, köriniş, bildirişnomalar va xavfsizlik. */
export default async function ContractorSettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const [[me], [notify]] = await Promise.all([
    db.select({ twoFactorEnabled: users.twoFactorEnabled }).from(users).where(eq(users.id, session.user.id)).limit(1),
    db.select().from(notificationSettings).where(eq(notificationSettings.userId, session.user.id)).limit(1),
  ]);

  return (
    <div>
      <PageHeader title={t("settings.pageTitle")} />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start">
        <div className="flex min-w-0 flex-col gap-8">
          <LookSection />
          <NotificationsSection inApp={notify?.inAppEnabled ?? true} email={notify?.emailEnabled ?? false} />
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <SecuritySections twoFactorEnabled={me.twoFactorEnabled} />
        </div>
        <div className="min-w-0 lg:col-span-2"><DeveloperCard /></div>
      </div>
    </div>
  );
}
