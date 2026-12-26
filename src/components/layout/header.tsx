"use client";
import { useEffect, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import {
  IconBuilding, IconChevronRight, IconHistory, IconLogout, IconSettings, IconShieldCheck, IconUser, IconUsers,
} from "@tabler/icons-react";
import { Link, usePathname } from "@/i18n/navigation";
import { LanguageChips } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { TonePicker } from "@/components/tone-picker";
import { NotificationBell } from "@/components/layout/notification-bell";
import { PrivacyToggle } from "@/components/layout/privacy-toggle";
import { CommandPalette } from "@/components/layout/command-palette";
import { BrandLogo } from "@/components/brand-logo";
import { UserAvatar } from "@/components/ui/user-avatar";
import { localizeName } from "@/lib/names";
import type { TablerIcon } from "@/components/layout/nav/types";
import { Line } from "@/components/ui-biib/Line";

const MENU_ICONS: Record<string, TablerIcon> = {
  profile: IconUser,
  employees: IconUsers,
  departments: IconBuilding,
  owner: IconShieldCheck,
  auditLog: IconHistory,
};

export type HeaderMenuLink = { key: string; href: string; label: string };

/**
 * Yuqori panel: logotip, qidiruv, qöng'iroq va profil. Kam işlatiladigan hamma narsa (til, mavzu,
 * boşqaruv bölimlari, sozlama, çiqiş) bitta joyda: profil menyusida. Telefon va kompyuterda bir xil.
 */
export function Header({
  portal,
  userName,
  avatarUrl,
  menuLinks = [],
  privacyToggle,
}: {
  portal: "staff" | "studio";
  userName: string;
  avatarUrl?: string | null;
  menuLinks?: HeaderMenuLink[];
  privacyToggle?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const staff = portal === "staff";
  const displayName = staff ? localizeName(userName, locale) : userName;
  const menuRef = useRef<HTMLDivElement>(null);
  // Menyu qaysi sahifada oçilgani saqlanadi: boşqa sahifaga ötilsa öz-özidan yopiladi.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const close = () => setOpenAt(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpenAt(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenAt(null);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="app-bar sticky top-0 z-header pt-[var(--safe-top)]">
      <div className="mx-auto flex h-[var(--header-h)] max-w-[1500px] items-center gap-2 px-4 md:px-8">
        <Link href={staff ? "/dashboard" : "/contractor/dashboard"} className="brand-plate">
          <BrandLogo />
        </Link>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          {staff && <CommandPalette />}
          {privacyToggle && <PrivacyToggle className="max-sm:hidden" />}
          <NotificationBell allHref={staff ? "/notifications" : "/contractor/notifications"} />

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => (open ? close() : setOpenAt(pathname))}
              aria-haspopup="menu"
              aria-expanded={open}
              aria-label={t("header.menu")}
              className="flex h-11 items-center gap-2.5 rounded-[var(--radius-control)] px-0.5 transition-colors hover:bg-[var(--surface-2)] md:pr-3"
            >
              <UserAvatar name={displayName} avatarUrl={avatarUrl} size="sm" clickable={false} />
              <Line className="hidden max-w-48 t-label text-[var(--ink)] md:inline">{displayName}</Line>
            </button>
            {open && (
              <div className="menu-in glass-strong absolute right-0 top-full z-modal mt-2 max-h-[calc(100dvh-var(--header-h)-1.5rem)] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-[var(--radius-card)] p-2">
                <p className="px-3 pb-2 pt-1.5 text-base font-bold text-[var(--ink)]">{displayName}</p>
                {menuLinks.map((m) => (
                  <MenuLink key={m.key} href={m.href} icon={MENU_ICONS[m.key]} label={m.label} onClick={close} />
                ))}
                <MenuLink
                  href={staff ? "/settings" : "/contractor/settings"}
                  icon={IconSettings}
                  label={t("header.accountSettings")}
                  onClick={close}
                />
                <div className="my-2 flex flex-col gap-3 border-y border-[var(--line)] px-3 py-3">
                  <LanguageChips />
                  <div className="flex items-center justify-between gap-3">
                    <span className="t-label text-[var(--ink)]">{t("theme.darkOn")}</span>
                    <ThemeToggle />
                  </div>
                  <div>
                    <p id="menu-tone" className="t-label text-[var(--ink)]">{t("theme.background")}</p>
                    <TonePicker labelledBy="menu-tone" />
                  </div>
                  {privacyToggle && (
                    <div className="flex items-center justify-between gap-3 sm:hidden">
                      <span className="t-label text-[var(--ink)]">{t("common.privacy.hide")}</span>
                      <PrivacyToggle />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/login" })}
                  className="flex h-12 w-full items-center gap-3 rounded-[var(--radius-control)] px-3 text-left t-label-l text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)]"
                >
                  <IconLogout className="size-5" stroke={1.75} aria-hidden /> {t("header.signOut")}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function MenuLink({ href, icon: Icon, label, onClick }: { href: string; icon?: TablerIcon; label: string; onClick: () => void }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex h-12 items-center gap-3 rounded-[var(--radius-control)] px-3 t-label-l text-[var(--ink)] transition-colors hover:bg-[var(--surface-2)]"
    >
      {Icon && <Icon className="size-5 shrink-0 text-[var(--ink-3)]" stroke={1.75} />}
      <Line className="flex-1">{label}</Line>
      <IconChevronRight className="size-4 shrink-0 text-[var(--ink-3)]" aria-hidden />
    </Link>
  );
}
