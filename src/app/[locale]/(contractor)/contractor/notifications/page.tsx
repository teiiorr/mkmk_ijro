import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { and, desc, eq } from "drizzle-orm";
import { IconChecks } from "@tabler/icons-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { NotificationDays } from "@/components/notifications/notification-days";
import { Button } from "@/components/ui-biib/Button";
import { markAllRead } from "@/server/actions/notifications";
import { visibleNotifications } from "@/lib/notifications/retired";

export const dynamic = "force-dynamic";

// Studiya bildirishnomalari — joriy foydalanuvchining bildirishnomalari. Faqat qoʻngʻiroqdan
// ochiladi; butun qator havola (server amallar qabul qiluvchiga mos).
export default async function ContractorNotificationsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();

  const rows = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, session.user.id), visibleNotifications()))
    .orderBy(desc(notifications.createdAt))
    .limit(200);

  return (
    <div>
      <PageHeader
        title={t("notifications.pageTitle")}
        actions={
          rows.some((n) => !n.isRead) && (
            <form action={markAllRead}>
              <Button type="submit" variant="glass" icon={IconChecks} className="btn-compact"><span className="btn-text">{t("notifications.markAllRead")}</span></Button>
            </form>
          )
        }
      />
      <NotificationDays items={rows} />
    </div>
  );
}
