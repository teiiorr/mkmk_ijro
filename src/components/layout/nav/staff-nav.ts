import { IconCalendar, IconCash, IconHome2, IconMovie, IconReportAnalytics, IconVideo } from "@tabler/icons-react";
import type { AdminLink, NavItem, NavRule } from "./types";

const ALL: NavRule = { kind: "all" };

/** Asosiy menyu: faqat eng kerakli uçta bölim. Telefonda şu röyxat pastki panelga çiqadi. */
export const STAFF_NAV: NavItem[] = [
  { key: "dashboard", href: "/dashboard", labelKey: "nav.dashboard", icon: IconHome2, rule: ALL },
  { key: "projects", href: "/projects", labelKey: "nav.projects", icon: IconMovie, badge: "reviewQueue", rule: ALL, views: ["/calendar", "/contractors"] },
  { key: "reports", href: "/reports/weekly", labelKey: "nav.reports", icon: IconReportAnalytics, rule: { kind: "flag", flag: "reports" }, views: ["/reports"] },
];

/** "Loyihalar" içidagi bölimlar: sahifaning tepasidagi tugmalar (ProjectSections). */
export const PROJECT_SECTIONS: NavItem[] = [
  { key: "calendar", href: "/calendar", labelKey: "nav.calendar", icon: IconCalendar, rule: ALL },
  { key: "payments", href: "/projects/payments", labelKey: "nav.payments", icon: IconCash, rule: { kind: "flag", flag: "money" } },
  { key: "studios", href: "/contractors", labelKey: "nav.contractors", icon: IconVideo, badge: "reviewQueue", rule: { kind: "flag", flag: "contractors" } },
];

/** Boşqaruv: kam işlatiladi, şuning uçun profil menyusida va faqat huquqi borlarga körinadi. */
export const STAFF_ADMIN: AdminLink[] = [
  { key: "employees", href: "/employees", labelKey: "nav.employees", rule: { kind: "flag", flag: "employees" } },
  { key: "departments", href: "/departments", labelKey: "nav.departments", rule: { kind: "positions", positions: ["direktor", "orinbosar"] } },
  { key: "owner", href: "/owner", labelKey: "nav.owner", rule: { kind: "owner" } },
  { key: "auditLog", href: "/audit-log", labelKey: "nav.auditLog", rule: { kind: "owner" } },
];

/** Toʻliq ekranli suhbat: pastki panel yaşiriladi. */
export const STAFF_FULLSCREEN = /^\/contractors\/[^/]+\/chat\/[^/]+/;
