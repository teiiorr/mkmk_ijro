import type { ComponentType } from "react";
import type { Position } from "@/lib/db/schema";

/** @tabler/icons-react belgisi. */
export type TablerIcon = ComponentType<{ size?: number; stroke?: number; className?: string }>;

/** Asinxron tekshiruvlar layoutda bir marta hisoblanadi. */
export type NavFlags = {
  contractors: boolean;
  money: boolean;
  reports: boolean;
  employees: boolean;
};
export type NavViewer = { position: Position; isOwner: boolean; flags: NavFlags };

export type NavRule =
  | { kind: "all" }
  | { kind: "positions"; positions: readonly Position[] }
  | { kind: "flag"; flag: keyof NavFlags }
  | { kind: "owner" };

export type NavBadge = "reviewQueue";

export type NavItem = {
  key: string;
  href: string;
  labelKey: string;
  icon: TablerIcon;
  rule: NavRule;
  /** Şu bölimga tegişli boşqa manzillar: menyuda çizilmaydi, faqat faollik uçun. */
  views?: string[];
  badge?: NavBadge;
};

/** Profil menyusidagi boşqaruv havolasi (belgisi header.tsx içida, kaliti böyiça). */
export type AdminLink = Pick<NavItem, "key" | "href" | "labelKey" | "rule">;
