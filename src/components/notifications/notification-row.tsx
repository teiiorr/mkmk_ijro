"use client";
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Row } from "@/components/ui-biib/Rows";
import { markNotificationRead } from "@/server/actions/notifications";

/**
 * Bildirişnomalar sahifasidagi qator: bosilganda öqilgan deb belgilanadi. Havolasi bölmasa
 * ham bosiş mumkin, aks holda bunday bildirişnomani yakka öqib bölmasdi.
 *
 * Sahifa server komponenti, şuning uçun "öqilgan" körinişi CSS orqali almaşadi: içidagi
 * elementlar `group-data-[read=true]/notif:` variantini işlatadi.
 */
export function NotificationRow({
  id,
  href,
  isRead,
  className,
  children,
}: {
  id: string;
  href: string | null;
  isRead: boolean;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [read, setRead] = useState(isRead);

  function onClick() {
    if (read) return;
    setRead(true);
    markNotificationRead(id)
      .then(() => { if (!href) router.refresh(); })
      .catch(() => setRead(false));
  }

  return (
    <Row href={href ?? undefined} onClick={onClick} className={className}>
      <div data-read={read} className="group/notif contents">
        {children}
      </div>
    </Row>
  );
}
