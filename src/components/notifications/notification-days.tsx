import { getLocale, getTranslations } from "next-intl/server";
import { IconBell } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { NotificationRow } from "@/components/notifications/notification-row";
import { Card } from "@/components/ui-biib/Card";
import { Line } from "@/components/ui-biib/Line";
import { Rows } from "@/components/ui-biib/Rows";
import { Section } from "@/components/ui-biib/Section";
import { dayTitle, formatTime, groupByDay } from "@/lib/dates";

type Item = { id: string; title: string; message: string | null; link: string | null; isRead: boolean; createdAt: Date };

/** Bildirişnomalar kunlar böyiça (Toşkent vaqti). Öqilmagani ajralib turadi. */
export async function NotificationDays({ items }: { items: Item[] }) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  if (items.length === 0) {
    return (
      <Card>
        <EmptyState icon={IconBell} title={t("notifications.empty")} />
      </Card>
    );
  }

  const words = { today: t("common.today"), yesterday: t("common.yesterday") };
  return (
    <div className="flex min-w-0 flex-col gap-8">
      {groupByDay(items, (n) => n.createdAt).map(([day, list]) => (
        <Section key={day} title={dayTitle(day, words, locale)}>
          <Card>
            <Rows>
              {list.map((n) => (
                <NotificationRow key={n.id} id={n.id} href={n.link} isRead={n.isRead}>
                  <span aria-hidden className="grid w-2 shrink-0 place-items-center">
                    {!n.isRead && <span className="size-2 rounded-full bg-[var(--tint)] group-data-[read=true]/notif:hidden" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <Line still className="font-medium text-[var(--ink)] group-data-[read=true]/notif:text-[var(--ink-2)]">{n.title}</Line>
                    {n.message && <Line className="t-small text-[var(--ink-3)]">{n.message}</Line>}
                  </span>
                  <time className="t-small shrink-0 tabular-nums text-[var(--ink-3)]">{formatTime(n.createdAt)}</time>
                </NotificationRow>
              ))}
            </Rows>
          </Card>
        </Section>
      ))}
    </div>
  );
}
