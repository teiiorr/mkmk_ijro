/** Studiya kartoçkasi bölimlari: sahifa (`?tab=`) va brauzerdagi yorliqlar bitta röyxatdan. */
export const STUDIO_TABS = ["projects", "tasks", "chat", "docs", "gallery", "info"] as const;
export type StudioTab = (typeof STUDIO_TABS)[number];
