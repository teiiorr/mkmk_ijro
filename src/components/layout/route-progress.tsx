"use client";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Sahifa yuklaniş çiziği. Havola bosilganda çiqadi, manzil özgarganda tugaydi. Harakat faqat
 * transform bilan (src/styles/motion.css), şuning uçun telefonda titramaydi.
 */
export function RouteProgress() {
  const here = `${usePathname()}?${useSearchParams()}`;
  const [from, setFrom] = useState<string | null>(null);
  const state = from === null ? null : from === here ? "run" : "done";

  useEffect(() => {
    if (state === null) return;
    // "run" uçun 10 soniya zaxira: sahifa oçilmasa ham çiziq osilib qolmaydi.
    const id = setTimeout(() => setFrom(null), state === "done" ? 320 : 10_000);
    return () => clearTimeout(id);
  }, [state]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a?.href || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const to = new URL(a.href, location.href);
      if (to.origin !== location.origin || to.pathname.startsWith("/api/")) return;
      if (to.pathname === location.pathname && to.search === location.search) return;
      setFrom(`${location.pathname}?${new URLSearchParams(location.search)}`);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return state ? <div className="route-bar" data-state={state} aria-hidden /> : null;
}
