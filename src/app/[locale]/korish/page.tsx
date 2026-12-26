import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { downloadHrefFor, safeViewerSrc } from "@/lib/app-shell";
import { FileViewer } from "@/components/viewer/file-viewer";

export const metadata: Metadata = { title: "Hujjat", robots: { index: false } };

/**
 * Hujjatni ilova içida köriş (/korish?src=/api/...&name=...). Asosan Android ilovasi uçun:
 * uning WebView'i PDF'ni oça olmaydi va yangi oynani qöllamaydi. Faylga ruxsatni src'dagi
 * API özi tekşiradi; bu yerda faqat tizimga kirganlik va manzil öz saytimizdagi API ekanligi.
 */
export default async function ViewerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const sp = await searchParams;
  const src = safeViewerSrc(typeof sp.src === "string" ? sp.src : null);
  if (!src) notFound();
  const name = typeof sp.name === "string" ? sp.name.slice(0, 255) : null;
  return <FileViewer src={src} name={name} downloadHref={downloadHrefFor(src)} />;
}
