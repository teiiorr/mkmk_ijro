"use client";
import { usePathname } from "@/i18n/navigation";
import {
  IconCalendarStats as CalendarStats,
  IconTrendingUp as TrendingUp,
  IconBuildingBank as BuildingBank,
  IconClipboardText as ClipboardText,
} from "@tabler/icons-react";
import { Segmented } from "@/components/ui-biib/Segmented";

const TABS = [
  { href: "/reports/weekly", key: "weekly", icon: CalendarStats },
  { href: "/reports/standup", key: "standup", icon: ClipboardText },
  { href: "/reports/slippage", key: "slippage", icon: TrendingUp },
  { href: "/reports/ministry", key: "ministry", icon: BuildingBank },
] as const;

/** Hisobot turlari. */
export function ReportsTabs({ labels }: { labels: { nav: string; weekly: string; standup: string; slippage: string; ministry: string } }) {
  const pathname = usePathname();
  const items = TABS.map(({ href, key, icon: Icon }) => ({
    href,
    label: labels[key],
    active: pathname === href || pathname.startsWith(`${href}/`),
    icon: <Icon className="size-[18px]" stroke={1.75} />,
  }));
  return <Segmented items={items} label={labels.nav} />;
}
