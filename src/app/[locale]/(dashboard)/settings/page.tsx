import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { notificationSettings, users } from "@/lib/db/schema";
import { DeveloperCard } from "@/components/settings/developer-card";
import { LookSection, NotificationsSection, SecuritySections } from "@/components/settings/settings-sections";
import { MyContactCardForm } from "@/components/staff/staff-directory/my-contact-card-form";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { getContactCard } from "@/server/queries/directory";

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const [[me], [notify], card] = await Promise.all([
    db.select({ phone: users.phone, twoFactorEnabled: users.twoFactorEnabled }).from(users).where(eq(users.id, session.user.id)).limit(1),
    db.select().from(notificationSettings).where(eq(notificationSettings.userId, session.user.id)).limit(1),
    getContactCard(session.user.id),
  ]);

  return (
    <div>
      <PageHeader title={t("settings.pageTitle")} />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start">
        <div className="flex min-w-0 flex-col gap-8">
          <LookSection />
          <NotificationsSection inApp={notify?.inAppEnabled ?? true} email={notify?.emailEnabled ?? false} />
          <SecuritySections twoFactorEnabled={me.twoFactorEnabled} />
        </div>
        <MyContactCardForm init={{ ...card, phone: me.phone }} />
        <div className="min-w-0 lg:col-span-2"><DeveloperCard /></div>
      </div>
    </div>
  );
}
