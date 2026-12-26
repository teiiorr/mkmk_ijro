"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Card } from "@/components/ui-biib/Card";
import { Line } from "@/components/ui-biib/Line";
import { useNav } from "./NavProvider";

/** Kompyuterdagi yon menyu: uçta asosiy bölim. */
export function Sidebar() {
  const t = useTranslations();
  const { items, activeKey, badges } = useNav();
  return (
    <aside className="hidden w-64 shrink-0 md:block">
      <Card bare className="sticky top-[calc(var(--header-h)+1.25rem)] m-4 mr-0 p-2.5">
        <nav aria-label={t("nav.menu")}>
          <ul className="flex flex-col gap-1">
            {items.map(({ key, href, labelKey, icon: Icon, badge }) => (
              <li key={key}>
                <Link href={href} aria-current={activeKey === key ? "page" : undefined} className="nav-row">
                  <Icon className="nav-row-icon size-5 shrink-0" stroke={1.75} />
                  <Line className="flex-1">{t(labelKey as "nav.dashboard")}</Line>
                  {badge && badges[badge] > 0 && <span className="nav-count">{badges[badge] > 99 ? "99+" : badges[badge]}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Card>
    </aside>
  );
}
