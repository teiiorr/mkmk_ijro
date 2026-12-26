import { describe, expect, it } from "vitest";
import type { Position } from "@/lib/db/schema";
import { PROJECT_SECTIONS, STAFF_ADMIN, STAFF_NAV } from "./staff-nav";
import { activeKey, allowedItems, isAllowed } from "./resolve";
import type { NavFlags, NavViewer } from "./types";

const viewer = (position: Position, isOwner = false, flags: Partial<NavFlags> = {}): NavViewer => ({
  position,
  isOwner,
  flags: { contractors: false, money: false, reports: false, employees: false, ...flags },
});
const FULL = viewer("direktor", false, { contractors: true, money: true, reports: true, employees: true });
const navKeys = (v: NavViewer) => allowedItems(STAFF_NAV, v).map((i) => i.key);
const sectionKeys = (v: NavViewer) => allowedItems(PROJECT_SECTIONS, v).map((i) => i.key);
const adminKeys = (v: NavViewer) => STAFF_ADMIN.filter((i) => isAllowed(i.rule, v)).map((i) => i.key);

describe("asosiy menyu", () => {
  it("faqat uçta band: boş sahifa, loyihalar va hisobot", () => {
    expect(navKeys(FULL)).toEqual(["dashboard", "projects", "reports"]);
  });

  it("kalendar, tölovlar va studiyalar Loyihalar içida", () => {
    expect(sectionKeys(FULL)).toEqual(["calendar", "payments", "studios"]);
  });

  it("huquqi yöq xodim tölov, studiya va hisobotni körmaydi", () => {
    expect(navKeys(viewer("mutaxassis"))).toEqual(["dashboard", "projects"]);
    expect(sectionKeys(viewer("mutaxassis"))).toEqual(["calendar"]);
  });
});

describe("profil menyusidagi boşqaruv", () => {
  it("faqat huquqi borlarga körinadi", () => {
    expect(adminKeys(viewer("mutaxassis"))).toEqual([]);
    expect(adminKeys(viewer("hr", false, { employees: true }))).toEqual(["employees"]);
    expect(adminKeys(viewer("direktor"))).toEqual(["departments"]);
    expect(adminKeys(viewer("mutaxassis", true, { employees: true }))).toEqual(["employees", "owner", "auditLog"]);
  });
});

describe("activeKey", () => {
  const items = allowedItems(STAFF_NAV, FULL);
  it.each([
    ["/dashboard", "dashboard"],
    ["/projects/123", "projects"],
    ["/projects/payments", "projects"],
    ["/calendar", "projects"],
    ["/contractors/requests", "projects"],
    ["/reports/weekly", "reports"],
    ["/reports/slippage", "reports"],
    ["/settings", null],
  ])("%s", (path, key) => {
    expect(activeKey(path, items)).toBe(key);
  });
});
