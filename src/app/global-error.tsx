"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import { reportError } from "@/lib/observability/report";

/**
 * Oxirgi chora: ildiz layout/template qulaganda ishlaydi va o'z <html>/<body>'siga ega.
 * next-intl provayderidan tashqarida bo'lgani uchun matn standart tilda (uz-latn) beriladi.
 */
export default function GlobalError({
  error,
  unstable_retry,
  reset,
}: {
  error: Error & { digest?: string };
  unstable_retry?: () => void;
  reset?: () => void;
}) {
  const retry = unstable_retry ?? reset;

  useEffect(() => {
    // Strukturali log + ixtiyoriy tashqi monitoring (ERROR_REPORT_URL).
    reportError(error, { boundary: "global-error", digest: error?.digest });
  }, [error]);
  return (
    <html lang="uz-Latn">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: "24px",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          background: "#090705",
          color: "#f5f1e8",
        }}
      >
        <div style={{ maxWidth: 460, textAlign: "center" }}>
          <h1 style={{ fontSize: 24, fontWeight: 600, margin: "0 0 8px" }}>Xatolik yuz berdi</h1>
          <p style={{ fontSize: 17, lineHeight: 1.5, opacity: 0.8, margin: "0 0 24px" }}>Sahifani yangilang. Takrorlansa, birozdan keyin qayta kiring.</p>
          {error?.digest && (
            <p style={{ fontSize: 14, opacity: 0.6, fontFamily: "ui-monospace, monospace" }}>
              #{error.digest}
            </p>
          )}
          <button
            onClick={() => (retry ? retry() : window.location.reload())}
            style={{
              cursor: "pointer",
              border: "none",
              borderRadius: 6,
              clipPath: "polygon(0 12px, 12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%)",
              minHeight: 48,
              padding: "0 24px",
              fontSize: 17,
              fontWeight: 500,
              color: "#fff",
              background: "#2563eb",
            }}
          >
            Qayta urinish
          </button>
        </div>
      </body>
    </html>
  );
}
