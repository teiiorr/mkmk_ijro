"use client";

/**
 * Birinçi çizişdan oldin işlaydigan kiçik skript (mavzu, maxfiy rejim). U faqat serverdan kelgan
 * HTML içida bajariladi; brauzerda React uni oddiy matn deb biladi va konsolga xato yozmaydi.
 */
export function InlineScript({ code }: { code: string }) {
  return (
    <script
      suppressHydrationWarning
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      dangerouslySetInnerHTML={{ __html: code }}
    />
  );
}
