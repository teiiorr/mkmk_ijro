import type { ReactNode } from "react";
import { Card } from "@/components/ui-biib/Card";

/**
 * Kiriş sahifalarining kartasi: sarlavha çapda, forma, pastda ikkilamçi havolalar.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <Card solid className="p-6 sm:p-8">
      <div className="flex flex-col gap-7">
        <div className="flex flex-col gap-1.5">
          <h1 className="t-h1">{title}</h1>
          {subtitle && <p className="t-small text-[var(--ink-2)]">{subtitle}</p>}
        </div>
        {children}
        {footer && (
          <div className="flex flex-col gap-2 border-t border-[var(--line)] pt-5 t-small">{footer}</div>
        )}
      </div>
    </Card>
  );
}

/** Ikkilamçi havola: kök va qalin, bosiş maydoni 44 px. */
export const AUTH_LINK = "link inline-flex min-h-11 items-center";
