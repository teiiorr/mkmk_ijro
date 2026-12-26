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
import { parseTake, sliceWindow, loadMoreHref } from "@/lib/pagination";
import { visibleNotifications } from "@/lib/notifications/retired";

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations("notifications");
  const tc = await getTranslations("common");
  const sp = await searchParams;

  // Load-more oynasi: bitta ortiq qator soʻrab, "yana bormi" ni aniqlaymiz.
  const take = parseTake(sp.take);
  const { items: rows, hasMore } = sliceWindow(
    await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, session.user.id), visibleNotifications()))
      .orderBy(desc(notifications.createdAt))
      .limit(take + 1),
    take,
  );

  return (
    <div>
      <PageHeader
        title={t("pageTitle")}
        actions={
          rows.some((n) => !n.isRead) && (
            <form action={markAllRead}>
              <Button type="submit" variant="glass" icon={IconChecks} className="btn-compact">
                <span className="btn-text">{t("markAllRead")}</span>
              </Button>
            </form>
          )
        }
      />
      <NotificationDays items={rows} />
      {hasMore && (
        <div className="mt-6 flex justify-center">
          <Button asChild variant="glass">
            <a href={loadMoreHref(sp, take)}>{tc("loadMore")}</a>
          </Button>
        </div>
      )}
    </div>
  );
}
