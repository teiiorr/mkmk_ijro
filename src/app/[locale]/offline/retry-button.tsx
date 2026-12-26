"use client";

import { useEffect, useState } from "react";
import { IconRefresh } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";

/** Qayta urinish. Internet qaytsa, sahifa özi yangilanadi. */
export function RetryButton({ label }: { label: string }) {
  const [busy, setBusy] = useState(false);
  const reload = () => {
    setBusy(true);
    window.location.reload();
  };

  useEffect(() => {
    const onOnline = () => window.location.reload();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);

  return (
    <Button icon={IconRefresh} loading={busy} onClick={reload}>
      {label}
    </Button>
  );
}
