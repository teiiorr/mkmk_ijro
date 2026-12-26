"use client";

import { useTranslations } from "next-intl";
import { IconArrowLeft } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { Line } from "@/components/ui-biib/Line";
import { Link } from "@/i18n/navigation";
import { useNav } from "./NavProvider";

/** "Loyihalar" tepasidagi bölimlar: kalendar, tölovlar va studiyalar. Menyuda emas, şu yerda turadi. */
export function ProjectSections() {
  const t = useTranslations();
  const { sections, badges } = useNav();
  return (
    <nav aria-label={t("nav.projects")}>
      <ul className="grid gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${sections.length}, minmax(0, 1fr))` }}>
        {sections.map(({ key, href, labelKey, icon: Icon, badge }) => (
          <li key={key} className="min-w-0">
            <Link href={href} className="section-tile">
              <Icon className="size-6 shrink-0 text-[var(--accent-text)]" stroke={1.75} />
              <Line className="max-w-full">{t(labelKey as "nav.calendar")}</Line>
              {badge && badges[badge] > 0 && <span className="nav-count tile-count">{badges[badge] > 99 ? "99+" : badges[badge]}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Bölimdan "Loyihalar"ga qaytiş. */
export function BackToProjects() {
  const t = useTranslations();
  return (
    <Button asChild variant="ghost" icon={IconArrowLeft} className="nav-arrow">
      <Link href="/projects" aria-label={`${t("common.back")}: ${t("nav.projects")}`} />
    </Button>
  );
}
