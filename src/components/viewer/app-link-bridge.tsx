"use client";
import { useEffect } from "react";
import { useLocale } from "next-intl";
import { isAndroidWebView, safeViewerSrc, viewerHref } from "@/lib/app-shell";

/**
 * Android ilovasi uçun havolalar: uning WebView'i `target="_blank"` va `window.open`ni
 * e'tiborsiz qoldiradi (köz tugmasi "bosilmaydi"), PDF'ni ham özi körsatmaydi. Ilovada
 * şunday havolalar şu oynada oçiladi, /api/ fayllari esa /korish sahifasida.
 * Oddiy brauzerlarda heç narsa qilmaydi.
 */
export function AppLinkBridge() {
  const locale = useLocale();

  useEffect(() => {
    if (!isAndroidWebView(navigator.userAgent)) return;

    const open = (href: string, name?: string | null): boolean => {
      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return false;
      }
      // Taşqi saytlarni ilova özi tizim brauzerida oçadi.
      if (url.origin !== window.location.origin) return false;
      const src = safeViewerSrc(url.pathname + url.search);
      const isDownload = /\/download$/.test(url.pathname) || url.searchParams.get("dl") === "1";
      window.location.href = src && !isDownload ? viewerHref(locale, src, name) : url.href;
      return true;
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target !== "_blank" || a.hasAttribute("download")) return;
      if (open(a.href, a.dataset.fileName)) e.preventDefault();
    };

    const nativeOpen = window.open;
    window.open = function (url?: string | URL, target?: string, features?: string) {
      if (url && open(String(url))) return null;
      return nativeOpen.call(window, url, target, features);
    };
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("click", onClick);
      window.open = nativeOpen;
    };
  }, [locale]);

  return null;
}
