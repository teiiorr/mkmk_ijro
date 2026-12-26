// Android ilovasi (android/ papkasidagi WebView öramasi) bilan işlaş uçun sof yordamçilar.
// Server ham, brauzer ham işlatadi: server-only emas.

/**
 * Android WebView'mi: "; wv)" belgisi har qanday Android WebView'da bor (bizning APK ham).
 * Keyingi APK versiyalari User-Agent'ga "IjroApp" qöşadi.
 */
export function isAndroidWebView(ua: string | null | undefined): boolean {
  return !!ua && (/;\s*wv\)/.test(ua) || ua.includes("IjroApp"));
}

const CYR: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "x", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
  ў: "o'", қ: "q", ғ: "g'", ҳ: "h",
};

/**
 * Fayl nomini ASCII'ga ötkazadi (kirill → lotin, oʻ/gʻ belgilari → ', qolgani "_").
 * Eski Android'lar Content-Disposition'dagi UTF-8 nomni (filename*) tuşunmaydi.
 */
export function asciiFileName(name: string): string {
  let out = "";
  for (const ch of name.normalize("NFC")) {
    const lower = ch.toLowerCase();
    if (lower in CYR) {
      const t = CYR[lower];
      out += ch !== lower && t ? t[0].toUpperCase() + t.slice(1) : t;
    } else if (/[ʻʼ‘’`]/.test(ch)) {
      out += "'";
    } else if (/[\x20-\x7e]/.test(ch)) {
      out += ch;
    } else {
      out += "_";
    }
  }
  const cleaned = out.replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, " ").trim();
  return cleaned || "hujjat";
}

/**
 * Content-Disposition sarlavhasi. Odatda: ASCII zaxira nomi + RFC 5987 böyiça asl nom.
 * Android ilovasi uçun esa faqat `attachment; filename="..."`: eski Android shu yozuvdan
 * boşqasini tanimaydi va faylni "download.bin" deb saqlaydi.
 */
export function contentDisposition(type: "attachment" | "inline", fileName: string, userAgent?: string | null): string {
  const name = fileName.replace(/[\r\n"]+/g, " ").trim() || "hujjat";
  if (isAndroidWebView(userAgent)) return `attachment; filename="${asciiFileName(name)}"`;
  const ascii = name.replace(/[^\x20-\x7e]+/g, "_").replace(/\\/g, "_");
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

/** Köriş sahifasi faqat öz saytimizdagi /api/ fayllarini oçadi: taşqi manzil yoki "//host" emas. */
export function safeViewerSrc(src: string | null | undefined): string | null {
  if (!src || !src.startsWith("/api/") || src.startsWith("//") || /[\\\s]/.test(src)) return null;
  return src;
}

export function viewerHref(locale: string, src: string, name?: string | null): string {
  const qs = new URLSearchParams({ src });
  if (name) qs.set("name", name);
  return `/${locale}/korish?${qs.toString()}`;
}

/** Köriş manzilidan yuklab oliş manzili: ".../view" → ".../download", boşqalari özi. */
export function downloadHrefFor(src: string): string {
  const [path, query] = src.split("?");
  if (/\/view$/.test(path)) return path.replace(/\/view$/, "/download") + (query ? `?${query}` : "");
  return src;
}
