import type { ReactNode } from "react";
import { Heading } from "./Heading";

/**
 * Sahifa sarlavhasi: chapga tekis (h1 markazda EMAS), öngda amallar (primary birinçi),
 * pastda ixtiyoriy asboblar qatori (segmented, filtrlar).
 *
 * Telefonda (qoidalar src/styles/ui.css, "Sahifa sarlavhasidagi amallar"):
 * - ro'yxat sahifasi (`back` yöq): amallar sarlavha bilan bir qatorda, "+" tugmasi faqat
 *   belgiga qisqaradi, şunda tugma alohida qatorda öngga osilib qolmaydi;
 * - kartoçka sahifasi (`back` bor): amallar sarlavha ostida; bir neçtasi butun kenglikda
 *   teng bölinadi.
 */
export function PageHeader({
  title,
  subtitle,
  back,
  actions,
  tools,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: ReactNode;
  actions?: ReactNode;
  tools?: ReactNode;
}) {
  const detail = Boolean(back);
  return (
    <header className="mb-5 flex flex-col gap-4 sm:mb-6">
      {/* Sarlavha kamida ~10rem oladi: amallar sığmasa ular keyingi qatorga ötadi, sarlavha
          esa harflar ustuniga siqilmaydi. */}
      <div className="flex flex-wrap items-start justify-between gap-3 sm:items-center">
        <div className="flex min-w-0 grow basis-[10rem] items-start gap-2 sm:items-center">
          {back}
          <div className="min-w-0 flex-1">
            {/* Telefonda qator töliq ishlatiladi (balance sarlavhani yarim kenglikda bölib qöyardi). */}
            <Heading level={1} className="min-w-0 break-words leading-[1.3] max-sm:text-pretty sm:truncate">
              {title}
            </Heading>
            {subtitle && <p className="mt-1 text-sm font-medium text-[var(--muted)]">{subtitle}</p>}
          </div>
        </div>
        {actions && (
          <div
            data-header-actions={detail ? "stretch" : "compact"}
            className="flex max-w-full flex-wrap items-center gap-2"
          >
            {actions}
          </div>
        )}
      </div>
      {tools && <div className="flex flex-wrap items-center gap-2">{tools}</div>}
    </header>
  );
}
