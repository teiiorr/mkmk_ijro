"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useNav } from "./NavProvider";
import { STAFF_FULLSCREEN } from "./staff-nav";
import { TabFace } from "./TabFace";

/** Telefondagi pastki panel: hamma bölim körinib turadi, yaşirin menyu yöq. */
export function MobileNav() {
  const t = useTranslations();
  const pathname = usePathname();
  const { items, activeKey, badges } = useNav();
  if (STAFF_FULLSCREEN.test(pathname)) return null;

  return (
    <nav aria-label={t("nav.menu")} className="tabbar md:hidden">
      <ul className="tabbar-list" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => (
          <li key={item.key} className="min-w-0">
            <Link href={item.href} className="tab" aria-current={activeKey === item.key ? "page" : undefined}>
              <TabFace
                icon={item.icon}
                active={activeKey === item.key}
                count={item.badge ? badges[item.badge] : 0}
                label={t(item.labelKey as "nav.dashboard")}
              />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
