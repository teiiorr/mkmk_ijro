"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  IconCalendarClock,
  IconClipboardList,
  IconCoins,
  IconFiles,
  IconFolder,
  IconLayoutDashboard,
  IconMenu2,
  IconMessageCircle,
  IconSettings,
  IconUser,
} from "@tabler/icons-react";
import { Link, usePathname } from "@/i18n/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { TabFace } from "./nav/TabFace";
import type { TablerIcon } from "./nav/types";

type StudioLink = { href: string; icon: TablerIcon; key: string };

/** Pastki panelda doim turadigan bölimlar. */
const PINNED: StudioLink[] = [
  { href: "/contractor/dashboard", icon: IconLayoutDashboard, key: "dashboard" },
  { href: "/contractor/projects", icon: IconFolder, key: "projects" },
  { href: "/contractor/chats", icon: IconMessageCircle, key: "chats" },
];
/** Qolganlari "Koʻproq" tugmasi ostida. */
const MORE: StudioLink[] = [
  { href: "/contractor/tasks", icon: IconClipboardList, key: "tasks" },
  { href: "/contractor/deadlines", icon: IconCalendarClock, key: "deadlines" },
  { href: "/contractor/payments", icon: IconCoins, key: "payments" },
  { href: "/contractor/documents", icon: IconFiles, key: "documents" },
  { href: "/contractor/profile", icon: IconUser, key: "profile" },
  { href: "/contractor/settings", icon: IconSettings, key: "settings" },
];

/** Studiya kabinetining telefondagi menyusi. */
export function ContractorMobileNav({ unread = 0 }: { unread?: number }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  // Suhbat butun ekranni egallaydi: panel yozuv maydonini töspasin.
  if (/^\/contractor\/chats\/[^/]+/.test(pathname)) return null;

  return (
    <nav aria-label={t("menu")} className="tabbar md:hidden">
      <ul className="tabbar-list grid-cols-4">
        {PINNED.map(({ href, icon, key }) => (
          <li key={key} className="min-w-0">
            <Link href={href} className="tab" aria-current={isActive(href) ? "page" : undefined}>
              <TabFace icon={icon} active={isActive(href)} count={key === "chats" ? unread : 0} label={t(key as "projects")} />
            </Link>
          </li>
        ))}
        <li className="min-w-0">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger className="tab w-full">
              <TabFace icon={IconMenu2} active={open || MORE.some((i) => isActive(i.href))} label={t("more")} />
            </DialogTrigger>
            <DialogContent aria-describedby={undefined}>
              <DialogHeader>
                <DialogTitle>{t("menu")}</DialogTitle>
              </DialogHeader>
              <ul className="grid grid-cols-1 gap-1">
                {MORE.map(({ href, icon: Icon, key }) => (
                  <li key={key}>
                    <Link href={href} onClick={() => setOpen(false)} className="nav-row" aria-current={isActive(href) ? "page" : undefined}>
                      <Icon className="nav-row-icon size-6 shrink-0" stroke={1.75} />
                      <span className="min-w-0 flex-1">{t(key as "projects")}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </DialogContent>
          </Dialog>
        </li>
      </ul>
    </nav>
  );
}
