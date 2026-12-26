"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { IconMovie, IconSearch, IconUser, IconVideo } from "@tabler/icons-react";
import { useRouter } from "@/i18n/navigation";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { SearchResults } from "@/server/queries/search";
import { cn } from "@/lib/utils";
import { Line } from "@/components/ui-biib/Line";

const EMPTY: SearchResults = { projects: [], studios: [], employees: [] };
const GROUPS = [
  { key: "projects", icon: IconMovie },
  { key: "studios", icon: IconVideo },
  { key: "employees", icon: IconUser },
] as const;

/** Qidiruv: film, rejissyor yoki studiya nomini yozsa yetadi. Telefonda tepada oçiladi, klaviatura yopib qöymaydi. */
export function CommandPalette() {
  const t = useTranslations("commandPalette");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  // Natija qaysi sörovga tegişliligi birga saqlanadi: eski javob yangi sörov ustiga çiqmaydi.
  const [found, setFound] = useState<{ q: string; results: SearchResults }>({ q: "", results: EMPTY });
  const [active, setActive] = useState(0);
  const openRef = useRef(false);
  useEffect(() => { openRef.current = open; }, [open]);

  const term = q.trim();
  const ready = term.length >= 2;
  const loading = ready && found.q !== term;
  const results = ready ? found.results : EMPTY;

  const onOpenChange = useCallback((o: boolean) => {
    setOpen(o);
    if (!o) { setQ(""); setFound({ q: "", results: EMPTY }); setActive(0); }
  }, []);

  // Ctrl/⌘+K — oçiş va yopiş.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); onOpenChange(!openRef.current); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onOpenChange]);

  useEffect(() => {
    if (!open || !ready) return;
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal, cache: "no-store" });
        const results = r.ok ? ((await r.json()) as { results: SearchResults }).results : EMPTY;
        setFound({ q: term, results });
        setActive(0);
      } catch {
        if (!ctrl.signal.aborted) setFound({ q: term, results: EMPTY });
      }
    }, 200);
    return () => { clearTimeout(id); ctrl.abort(); };
  }, [term, ready, open]);

  const flat = useMemo(() => GROUPS.flatMap((g) => results[g.key]), [results]);
  const go = useCallback((href: string) => { onOpenChange(false); router.push(href); }, [onOpenChange, router]);

  function onInputKey(e: React.KeyboardEvent) {
    if (flat.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (i + 1) % flat.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (i - 1 + flat.length) % flat.length); }
    else if (e.key === "Enter") { e.preventDefault(); go(flat[active].href); }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        aria-label={t("open")}
        className="flex h-11 items-center gap-2 rounded-[var(--radius-control)] px-3 t-label text-[var(--ink-2)] transition-colors hover:bg-[var(--surface-2)] md:min-w-60 md:border md:border-[var(--line)] md:bg-[var(--surface)] lg:min-w-80"
      >
        <IconSearch className="size-[22px] md:size-5" stroke={1.75} aria-hidden />
        <span className="hidden md:inline">{t("open")}</span>
      </button>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="search-panel" aria-describedby={undefined} closeClassName="top-1.5">
          <DialogTitle className="sr-only">{t("open")}</DialogTitle>
          <div className="flex items-center gap-3 border-b border-[var(--line)] pl-4 pr-14">
            <IconSearch className="size-5 shrink-0 text-[var(--ink-3)]" aria-hidden />
            <input
              autoFocus
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onInputKey}
              placeholder={t("placeholder")}
              aria-label={t("open")}
              className="h-14 w-full min-w-0 bg-transparent text-base font-medium text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
            />
          </div>

          <div className="overflow-y-auto overscroll-contain p-2">
            {flat.length === 0 ? (
              <p className="px-3 py-8 text-center t-small text-[var(--ink-2)]">
                {!ready ? t("hint") : loading ? t("searching") : t("noResults")}
              </p>
            ) : (
              GROUPS.map(({ key, icon: Icon }, gi) => {
                const hits = results[key];
                if (hits.length === 0) return null;
                const before = GROUPS.slice(0, gi).reduce((n, g) => n + results[g.key].length, 0);
                return (
                  <div key={key}>
                    <p className="px-3 pb-1 pt-2 t-micro text-[var(--ink-3)]">{t(`groups.${key}`)}</p>
                    {hits.map((h, i) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => go(h.href)}
                        onMouseEnter={() => setActive(before + i)}
                        className={cn(
                          "flex min-h-13 w-full items-center gap-3 rounded-[var(--radius-control)] px-3 py-2 text-left",
                          before + i === active && "bg-[var(--surface-2)]",
                        )}
                      >
                        <Icon className="size-5 shrink-0 text-[var(--ink-3)]" stroke={1.75} aria-hidden />
                        <span className="min-w-0 flex-1">
                          <Line still className="t-label-l text-[var(--ink)]">{h.label}</Line>
                          {h.sub && <Line className="t-small text-[var(--ink-3)]">{h.sub}</Line>}
                        </span>
                      </button>
                    ))}
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
