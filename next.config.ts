import type { NextConfig } from "next";
import { createRequire } from "node:module";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// Vercel Blob ulangan bölsa, katta fayllar brauzerdan toğridan-toğri omborga yuklanadi (lib/files/send.ts).
const directUploads = !!process.env.BLOB_READ_WRITE_TOKEN;

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_DIRECT_UPLOADS: directUploads ? "1" : "",
    // Parolsiz kiriş tugmasi: src/lib/auth/index.ts
    NEXT_PUBLIC_SKIP_LOGIN: process.env.SKIP_LOGIN_EMAIL ? "1" : "",
  },
  reactStrictMode: true,
  // standalone copies only what's needed into .next/standalone for prod.
  // Pair with `cp -r .next/static .next/standalone/.next/static && cp -r public .next/standalone/public`
  // in the deploy script so node .next/standalone/server.js boots cleanly.
  output: "standalone",
  // App stays behind nginx; trust the X-Forwarded-* headers it sets.
  poweredByHeader: false,
  // Trim the client bundle: rewrite barrel imports from these big libs into
  // direct per-module imports so only what's used ships.
  serverExternalPackages: ["exceljs", "@react-pdf/renderer", "rimraf", "sharp"],
  experimental: {
    optimizePackageImports: ["date-fns", "@tabler/icons-react"],
    // Server Actions buffer the ENTIRE request body in memory before our code
    // runs — dangerous on the 2GB production box (shared with Postgres), where a
    // big buffered upload can trip the OOM killer. So large files DON'T go through
    // Server Actions: stage-document uploads stream straight to disk via the route
    // handler at /api/files/stage-docs (constant memory). This limit only covers
    // the remaining small Server-Action uploads (posters, short attachments); keep
    // it modest so nothing buffers tens of MB in RAM.
    serverActions: {
      bodySizeLimit: "30mb",
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "img-src 'self' data: blob:",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
              "style-src 'self' 'unsafe-inline'",
              "font-src 'self' data: https://fonts.gstatic.com",
              `connect-src 'self' ws: wss:${directUploads ? " https://vercel.com/api/blob/" : ""}`,
              "frame-ancestors 'none'",
              "base-uri 'self'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

const withIntl = withNextIntl(nextConfig);

// @next/bundle-analyzer faqat `ANALYZE=true` boʻlganda ulanadi — standart build
// (va `tsc`) oʻzgarmaydi. Paket aynan şu holatdagina `createRequire` orqali
// yuklanadi, şuning uçun u oʻrnatilmagan boʻlsa ham oddiy build buzilmaydi.
function withBundleAnalyzer(config: NextConfig): NextConfig {
  if (process.env.ANALYZE !== "true") return config;
  const req = createRequire(import.meta.url);
  return req("@next/bundle-analyzer")({ enabled: true })(config);
}

export default withBundleAnalyzer(withIntl);
