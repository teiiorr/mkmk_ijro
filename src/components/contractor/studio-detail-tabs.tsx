"use client";
import { useTranslations } from "next-intl";
import { IconChecklist, IconFile, IconFolder, IconInfoCircle, IconMessageCircle, IconPhoto } from "@tabler/icons-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { STUDIO_TABS, type StudioTab } from "@/lib/contractors/studio-tabs";

const ICON: Record<StudioTab, typeof IconFile> = {
  projects: IconFolder,
  tasks: IconChecklist,
  chat: IconMessageCircle,
  docs: IconFile,
  gallery: IconPhoto,
  info: IconInfoCircle,
};

/** Studiya sahifasi bölimlari. Telefonda siğmagani yonga suriladi. */
export function StudioDetailTabs({
  slots,
  counts,
  defaultTab = "projects",
}: {
  slots: Record<StudioTab, React.ReactNode>;
  counts: Partial<Record<StudioTab, number>>;
  defaultTab?: StudioTab;
}) {
  const t = useTranslations("contractors.detail.tabs");
  return (
    <Tabs defaultValue={defaultTab}>
      <TabsList className="w-full sm:w-auto">
        {STUDIO_TABS.map((tab) => {
          const Icon = ICON[tab];
          const n = counts[tab] ?? 0;
          return (
            <TabsTrigger key={tab} value={tab}>
              <Icon className="size-[18px] max-sm:hidden" stroke={1.75} aria-hidden />
              {t(tab)}
              {n > 0 && <span className="tabular-nums text-[var(--ink-3)]">{n}</span>}
            </TabsTrigger>
          );
        })}
      </TabsList>
      {STUDIO_TABS.map((tab) => (
        <TabsContent key={tab} value={tab}>
          {slots[tab]}
        </TabsContent>
      ))}
    </Tabs>
  );
}
