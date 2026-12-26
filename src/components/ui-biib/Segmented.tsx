"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { centerActive } from "@/lib/center-active";
import { cn } from "@/lib/utils";

export type SegmentedItem = { href: string; label: string; active: boolean; icon?: ReactNode; count?: number };

/**
 * Bir maʼlumotning körinişlari orasida ötiş. Telefonda butun kenglikni böladi, sığmasa yonga suriladi va
 * tanlangani doim körinib turadi. Belgilar faqat keng ekranda.
 */
export function Segmented({ items, className, label }: { items: SegmentedItem[]; className?: string; label?: string }) {
  const ref = useRef<HTMLElement>(null);
  const active = items.find((it) => it.active)?.href;
  useEffect(() => centerActive(ref.current, "[aria-current]"), [active]);
  return (
    <nav ref={ref} aria-label={label} className={cn("segmented w-full sm:w-auto", className)}>
      {items.map((it) => (
        <Link key={it.href} href={it.href} aria-current={it.active ? "page" : undefined} className="segment">
          {it.icon && <span aria-hidden className="max-sm:hidden">{it.icon}</span>}
          {it.label}
          {it.count ? <span className="tabular-nums text-[var(--ink-3)]">{it.count}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
