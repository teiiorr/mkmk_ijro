"use client";

import { useEffect, useRef } from "react";

export type ChipItem = { value: string; label: string; count: number };

/** Bir qatorda suriladigan tanlov: tanlangani doim körinib turadi. */
export function Chips({ items, value, onChange, label }: { items: ChipItem[]; value: string; onChange: (value: string) => void; label: string }) {
  const listRef = useRef<HTMLDivElement>(null);

  // Tanlangan bölim ekrandan taşqarida bölsa, qatorni özi suradi (sahifa qimirlamaydi).
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!list || !active) return;
    const left = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
    list.scrollTo({ left: Math.max(0, left), behavior: "auto" });
  }, [value]);

  return (
    <div ref={listRef} role="group" aria-label={label} className="chips">
      {items.map((item) => (
        <button key={item.value} type="button" aria-pressed={item.value === value} onClick={() => onChange(item.value)} className="chip">
          {item.label}
          <span className="tabular-nums opacity-70">{item.count}</span>
        </button>
      ))}
    </div>
  );
}
