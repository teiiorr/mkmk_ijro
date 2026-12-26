"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";
import { activeKey as computeActiveKey, allowedItems } from "./resolve";
import { PROJECT_SECTIONS, STAFF_NAV } from "./staff-nav";
import type { NavBadge, NavItem, NavViewer } from "./types";

type NavContextValue = {
  items: NavItem[];
  /** "Loyihalar" içidagi bölimlar. */
  sections: NavItem[];
  badges: Record<NavBadge, number>;
  activeKey: string | null;
};

const NavContext = createContext<NavContextValue | null>(null);

/** Yon menyu (kompyuter) va pastki panel (telefon) uçun bitta manba: huquqlar, faol band, sonlar. */
export function NavProvider({ viewer, badges, children }: { viewer: NavViewer; badges: Record<NavBadge, number>; children: ReactNode }) {
  const pathname = usePathname();
  const items = useMemo(() => allowedItems(STAFF_NAV, viewer), [viewer]);
  const sections = useMemo(() => allowedItems(PROJECT_SECTIONS, viewer), [viewer]);
  const activeKey = computeActiveKey(pathname, items);
  const value = useMemo(() => ({ items, sections, badges, activeKey }), [items, sections, badges, activeKey]);
  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
}

export function useNav(): NavContextValue {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error("useNav NavProvider ichida ishlatilishi kerak");
  return ctx;
}
