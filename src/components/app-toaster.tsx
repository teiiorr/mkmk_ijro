"use client";
import { Toaster } from "sonner";
import { IconAlertTriangle, IconCircleCheck, IconCircleX, IconInfoCircle } from "@tabler/icons-react";
import { useTheme } from "@/lib/use-theme";

/** Natija xabari: yuqorida, sarlavha ostida çiqadi. Pastki panel va klaviatura uni yopmaydi. */
export function AppToaster() {
  const { resolved } = useTheme();
  return (
    <Toaster
      theme={resolved}
      position="top-center"
      offset={{ top: "calc(var(--header-h) + var(--safe-top) + 12px)" }}
      mobileOffset={{ top: "calc(var(--header-h) + var(--safe-top) + 8px)", left: 12, right: 12 }}
      duration={3500}
      icons={{
        success: <IconCircleCheck className="check-in size-6 text-[var(--success)]" stroke={2} />,
        error: <IconCircleX className="check-in size-6 text-[var(--danger)]" stroke={2} />,
        warning: <IconAlertTriangle className="check-in size-6 text-[var(--warning)]" stroke={2} />,
        info: <IconInfoCircle className="check-in size-6 text-[var(--info)]" stroke={2} />,
      }}
      toastOptions={{
        style: {
          fontFamily: "var(--font-sans)",
          fontSize: "0.9375rem",
          fontWeight: 600,
          gap: "12px",
          padding: "14px 16px",
          borderRadius: "var(--radius-control)",
          background: "var(--surface)",
          color: "var(--ink)",
          border: "1px solid var(--line)",
          boxShadow: "var(--shadow-3)",
        },
      }}
    />
  );
}
