"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { IconBell, IconChecks } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { useTranslations, useLocale } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { markAllRead, markNotificationRead, markNotificationsReadByPath } from "@/server/actions/notifications";
import { formatDateTime } from "@/lib/dates";
import { Line } from "@/components/ui-biib/Line";

// Bildirişnoma havolasi bilan joriy yölni soliştiriş uçun (?query va #hash hisobga olinmaydi).
const linkPath = (link: string) => link.replace(/[?#].*$/, "");

type Item = {
  id: string;
  title: string;
  message: string | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
};

export function NotificationBell({ allHref }: { allHref: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<Item[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const openRef = useRef(false);
  useEffect(() => { openRef.current = open; }, [open]);
  // Toast takrorlanmasligi uchun oxirgi ko'rilgan bildirishnoma id'si.
  const lastTopRef = useRef<string | null>(null);
  const seededRef = useRef(false);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onClick);
    return () => document.removeEventListener("pointerdown", onClick);
  }, []);

  const refreshCount = useCallback(async () => {
    try {
      const r = await fetch("/api/notifications/unread-count", { cache: "no-store" });
      if (r.ok) {
        const j = (await r.json()) as { count: number };
        setUnread(j.count);
      }
    } catch { /* tarmoq xatosi — e'tiborsiz */ }
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/notifications/recent", { cache: "no-store" });
      if (r.ok) {
        const j = (await r.json()) as { items: Item[] };
        setItems(j.items);
        lastTopRef.current = j.items[0]?.id ?? null;
        seededRef.current = true;
      }
    } catch { /* tarmoq xatosi — e'tiborsiz */ }
  }, []);

  // Yangi bildirishnoma signali (SSE) yoki fallback polling kelganda.
  const onIncoming = useCallback(async () => {
    refreshCount();
    try {
      const r = await fetch("/api/notifications/recent", { cache: "no-store" });
      if (!r.ok) return;
      const j = (await r.json()) as { items: Item[] };
      if (openRef.current) setItems(j.items);
      const top = j.items[0];
      if (top && !top.isRead && top.id !== lastTopRef.current) {
        if (seededRef.current) toast(top.title, { description: top.message ?? undefined });
        lastTopRef.current = top.id;
      }
      seededRef.current = true;
    } catch { /* e'tiborsiz */ }
  }, [refreshCount]);

  // Boshlang'ich hisob + oxirgi bildirishnomani "urug'lash" (mavjudlariga toast chiqmasin).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await refreshCount();
      if (!cancelled) await load();
    })();
    return () => { cancelled = true; };
  }, [refreshCount, load]);

  // Fallback: 60 soniyalik polling (SSE ishlamasa ham hisob yangilanadi).
  useEffect(() => {
    const id = setInterval(refreshCount, 60_000);
    return () => clearInterval(id);
  }, [refreshCount]);

  // Real vaqt: SSE oqimi. Xatoda brauzer o'zi qayta ulanadi; polling zaxira bo'lib qoladi.
  useEffect(() => {
    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/notifications/stream");
      es.addEventListener("notify", () => { onIncoming(); });
    } catch { /* EventSource qo'llab-quvvatlanmasa — polling ishlaydi */ }
    return () => { es?.close(); };
  }, [onIncoming]);

  // Havola olib boradigan sahifa oçilganda (qöngiroq orqali yoki boşqa yöl bilan) unga
  // tegişli bildirişnomalar öqilgan bölib, hisoblagiç kamayadi. Öqilmagan bölmasa, serverga
  // sörov yuborilmaydi.
  const hasUnread = unread > 0;
  useEffect(() => {
    if (!hasUnread) return;
    let cancelled = false;
    markNotificationsReadByPath(pathname)
      .then((res) => {
        if (cancelled || !res.ok || res.count === 0) return;
        setUnread((u) => Math.max(0, u - res.count));
        setItems((list) => list.map((n) => (n.link && linkPath(n.link) === pathname ? { ...n, isRead: true } : n)));
      })
      .catch(() => { /* tarmoq xatosi: keyingi polling tuzatadi */ });
    return () => { cancelled = true; };
  }, [pathname, hasUnread]);

  function openItem(n: Item) {
    setOpen(false);
    if (n.isRead) return;
    // Optimistik: raqam darhol bittaga kamayadi, server javobini kutmaymiz.
    setItems((list) => list.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
    setUnread((u) => Math.max(0, u - 1));
    markNotificationRead(n.id).catch(() => refreshCount());
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) load();
  }

  async function readAll() {
    await markAllRead();
    setUnread(0);
    load();
  }

  return (
    <div ref={ref} className="relative">
      <Button iconOnly variant="ghost" icon={IconBell} aria-label={unread > 0 ? `${t("nav.notifications")}: ${unread}` : t("nav.notifications")} aria-expanded={open} onClick={toggle} />
      {unread > 0 && <span aria-hidden className="nav-count check-in pointer-events-none absolute right-0.5 top-0.5">{unread > 99 ? "99+" : unread}</span>}
      {open && (
        <div className="menu-in fixed left-2 right-2 top-[calc(var(--header-h)+var(--safe-top)+0.5rem)] z-modal rounded-[var(--radius-panel)] glass-strong overflow-hidden sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-3 sm:w-[380px] sm:max-w-[calc(100vw-1rem)]">
          <div className="flex min-h-14 items-center justify-between gap-3 border-b border-[var(--line)] pl-5 pr-3">
            <p className="t-h4 text-[var(--ink)]">{t("nav.notifications")}</p>
            {unread > 0 && <Button variant="ghost" size="40" icon={IconChecks} onClick={() => void readAll()}>{t("notifications.markAllRead")}</Button>}
          </div>
          <div className="max-h-[60dvh] overflow-y-auto overscroll-contain">
            {items.length === 0 ? (
              <p className="py-10 text-center text-[var(--ink-2)]">{t("notifications.empty")}</p>
            ) : (
              items.map((n) => (
                <Link
                  key={n.id}
                  href={n.link ?? allHref}
                  onClick={() => openItem(n)}
                  className={cn(
                    "block border-b border-[var(--line)] px-5 py-3 transition-colors last:border-0 hover:bg-[var(--surface-2)]",
                    !n.isRead && "bg-[var(--surface-2)]"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    {!n.isRead && <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-[var(--tint)]" />}
                    <Line still className="flex-1 font-medium text-[var(--ink)]">{n.title}</Line>
                  </span>
                  {n.message && <Line className="t-small text-[var(--ink-2)]">{n.message}</Line>}
                  <span className="t-small tabular-nums text-[var(--ink-3)]">{formatDateTime(n.createdAt, locale)}</span>
                </Link>
              ))
            )}
          </div>
          <div className="flex justify-end border-t border-[var(--line)] px-5 py-1">
            <Link href={allHref} onClick={() => setOpen(false)} className="link inline-flex min-h-11 items-center">{t("notifications.viewAll")}</Link>
          </div>
        </div>
      )}
    </div>
  );
}
