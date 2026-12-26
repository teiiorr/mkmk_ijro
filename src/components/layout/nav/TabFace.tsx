"use client";

import { useLinkStatus } from "next/link";
import type { TablerIcon } from "./types";

/** Bosilgan zahoti yonadi: yangi sahifa yuklanguncha foydalanuvçi bosganini köradi. */
export function TabFace({ icon: Icon, active, count = 0, label }: { icon: TablerIcon; active: boolean; count?: number; label: string }) {
  const { pending } = useLinkStatus();
  return (
    <span className="tab-face" data-active={active || pending || undefined}>
      <span className="tab-icon">
        <Icon className="size-6" stroke={1.75} />
        {count > 0 && <span className="nav-count tab-count">{count > 99 ? "99+" : count}</span>}
      </span>
      <span className="tab-label">{label}</span>
    </span>
  );
}
