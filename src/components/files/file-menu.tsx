"use client";
import { useTranslations } from "next-intl";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { IconDotsVertical, IconDownload } from "@tabler/icons-react";
import { Button, type TablerIcon } from "@/components/ui-biib/Button";
import { MENU_ITEM } from "@/components/ui-biib/menu";
import { cn } from "@/lib/utils";

export type FileMenuItem = { label: string; icon: TablerIcon; danger?: boolean; onSelect: () => void };

/** Fayl qatorining öng çetidagi menyu: yuklab oliş va qöşimça amallar. */
export function FileMenu({ name, downloadHref, items = [], busy }: { name: string; downloadHref: string; items?: FileMenuItem[]; busy?: boolean }) {
  const t = useTranslations("common");
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button iconOnly variant="ghost" icon={IconDotsVertical} className="-mr-3" disabled={busy} loading={busy} aria-label={`${t("actions")}: ${name}`} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className="menu-panel">
          <DropdownMenu.Item asChild className={MENU_ITEM}>
            <a href={downloadHref} download>
              <IconDownload className="size-5 text-[var(--ink-3)]" />
              {t("download")}
            </a>
          </DropdownMenu.Item>
          {items.map(({ label, icon: Icon, danger, onSelect }) => (
            <DropdownMenu.Item key={label} className={cn(MENU_ITEM, danger && "text-[var(--danger)]")} onSelect={onSelect}>
              <Icon className={cn("size-5", !danger && "text-[var(--ink-3)]")} />
              {label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
