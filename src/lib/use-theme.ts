"use client";
import { useMemo, useSyncExternalStore } from "react";
import { isTone, type Tone } from "@/lib/appearance";

export type Theme = "light" | "dark" | "system";
export type Resolved = "light" | "dark";

/*
 * Mavzu va fon rangi localStorage'da turadi, <html> atributlariga yoziladi (src/styles/brand.css).
 * Birinçi çizişda buni <head> skripti qiladi (lib/appearance.ts), keyin şu yer.
 */
const DARK_QUERY = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();
const read = (key: string) => {
  try { return localStorage.getItem(key); } catch { return null; }
};

function current(): { theme: Theme; tone: Tone } {
  const theme = read("theme");
  const tone = read("tone");
  return { theme: theme === "light" || theme === "dark" ? theme : "system", tone: isTone(tone) ? tone : "gold" };
}
const resolve = (theme: Theme): Resolved => (theme === "system" ? (matchMedia(DARK_QUERY).matches ? "dark" : "light") : theme);

function apply() {
  const { theme, tone } = current();
  const resolved = resolve(theme);
  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  if (tone === "gold") delete root.dataset.tone;
  else root.dataset.tone = tone;
  // Brauzer paneli ham sahifa foni rangida.
  const bg = getComputedStyle(root).getPropertyValue("--bg").trim();
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => { m.content = bg; });
}

function change(key: "theme" | "tone", value: string) {
  try { localStorage.setItem(key, value); } catch {}
  apply();
  listeners.forEach((l) => l());
}

function onOutside() {
  apply();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    apply();
    matchMedia(DARK_QUERY).addEventListener("change", onOutside);
    window.addEventListener("storage", onOutside);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    matchMedia(DARK_QUERY).removeEventListener("change", onOutside);
    window.removeEventListener("storage", onOutside);
  };
}

const snapshot = () => {
  const { theme, tone } = current();
  return `${theme} ${resolve(theme)} ${tone}`;
};
const serverSnapshot = () => "system dark gold";

export function useTheme() {
  const value = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return useMemo(() => {
    const [theme, resolved, tone] = value.split(" ") as [Theme, Resolved, Tone];
    return {
      theme, resolved, tone,
      setTheme: (t: Theme) => change("theme", t),
      setTone: (t: Tone) => change("tone", t),
    };
  }, [value]);
}
