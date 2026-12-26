import { redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { and, desc, eq } from "drizzle-orm";
import { IconChecks as CheckCheck } from "@tabler/icons-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { Card } from "@/components/ui-biib/Card";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Rows } from "@/components/ui-biib/Rows";
import { NotificationRow } from "@/components/notifications/notification-row";
import { Button } from "@/components/ui-biib/Button";
import { markAllRead } from "@/server/actions/notifications";
import { formatDateTime } from "@/lib/dates";
import { visibleNotifications } from "@/lib/notifications/retired";

export const dynamic = "force-dynamic";

// Studiya bildirishnomalari — joriy foydalanuvchining bildirishnomalari. Faqat qoʻngʻiroqdan
// ochiladi; butun qator havola (server amallar qabul qiluvchiga mos).
export default async function ContractorNotificationsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const locale = await getLocale();

  const rows = await db
    .select()
    .from(notifications)
    .where(and(eq(notifications.userId, session.user.id), visibleNotifications()))
    .orderBy(desc(notifications.createdAt))
    .limit(200);

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={t("notifications.pageTitle")}
        actions={
          <form action={markAllRead}>
            <Button type="submit" variant="glass" size="40" icon={CheckCheck}>{t("notifications.markAllRead")}</Button>
          </form>
        }
      />
      <Card bare className="px-5 sm:px-6">
        {rows.length === 0 ? (
          <p className="py-10 text-center t-small text-[var(--ink-3)]">{t("notifications.empty")}</p>
        ) : (
          <Rows>
            {rows.map((n) => (
              <NotificationRow key={n.id} id={n.id} href={n.link} isRead={n.isRead}>
                {!n.isRead && <span className="mt-1.5 size-2 shrink-0 self-start rounded-full bg-[var(--tint)] group-data-[read=true]/notif:hidden" aria-hidden />}
                <div className="min-w-0 flex-1">
                  <p className={n.isRead ? "truncate text-[0.9375rem] font-medium text-[var(--ink-2)]" : "truncate text-[0.9375rem] font-bold text-[var(--ink)] group-data-[read=true]/notif:font-medium group-data-[read=true]/notif:text-[var(--ink-2)]"}>
                    {n.title}
                  </p>
                  {n.message && <p className="mt-0.5 line-clamp-2 t-small text-[var(--ink-3)]">{n.message}</p>}
                </div>
                <span className="shrink-0 whitespace-nowrap t-micro tabular-nums text-[var(--ink-3)]">{formatDateTime(n.createdAt, locale)}</span>
              </NotificationRow>
            ))}
          </Rows>
        )}
      </Card>
    </div>
  );
}
