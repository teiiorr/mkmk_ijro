"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
  IconArrowLeft as Back,
  IconDownload as Download,
  IconMinus as Minus,
  IconPlus as Plus,
  IconLoader2 as Loader,
  IconFileAlert as FileAlert,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { PDFJS_BASE } from "@/lib/app-shell/pdfjs";

type Size = { w: number; h: number };
type State =
  | { kind: "loading"; progress: number | null }
  | { kind: "pdf"; doc: PDFDocumentProxy; sizes: Size[] }
  | { kind: "image"; url: string }
  | { kind: "error"; code: "forbidden" | "not_found" | "failed" };

const ZOOMS = [0.75, 1, 1.25, 1.5, 2, 2.5, 3];
const PAGE_GAP = 12;
// Sahifa kengligi: telefonda ekran böyiça, kompyuterda öqiş uçun qulay çegaragaça.
const MAX_PAGE_WIDTH = 920;
// Bitta canvas piksellari: katta varaqni 2x zichlikda çizganda eski telefonlar xotirasi tugaydi.
const MAX_CANVAS_PIXELS = 12_000_000;

/**
 * Fayl köriş: PDF'ni pdf.js bilan sahifama-sahifa çizadi, rasmni oddiy körsatadi.
 * Android ilovasidagi WebView PDF'ni özi oça olmaydi, şuning uçun hujjatlar şu yerda oçiladi.
 * Yuqorida doim "Orqaga" va "Yuklab oliş"; pastda masştab va sahifa raqami.
 */
export function FileViewer({ src, name, downloadHref }: { src: string; name: string | null; downloadHref: string }) {
  const t = useTranslations("viewer");
  const locale = useLocale();
  const [state, setState] = useState<State>({ kind: "loading", progress: null });
  const [title, setTitle] = useState(name ?? "");
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const ctrl = new AbortController();
    let objectUrl: string | null = null;
    let doc: PDFDocumentProxy | null = null;

    (async () => {
      try {
        const res = await fetch(src, { credentials: "same-origin", signal: ctrl.signal });
        if (!res.ok) {
          setState({ kind: "error", code: res.status === 403 || res.status === 401 ? "forbidden" : res.status === 404 ? "not_found" : "failed" });
          return;
        }
        if (!name) setTitle(fileNameFrom(res.headers.get("content-disposition")) ?? lastSegment(src));
        const type = res.headers.get("content-type") ?? "";
        const bytes = await readAll(res, (p) => setState({ kind: "loading", progress: p }));

        if (type.startsWith("image/")) {
          objectUrl = URL.createObjectURL(new Blob([bytes], { type }));
          setState({ kind: "image", url: objectUrl });
          return;
        }
        if (!isPdf(bytes)) {
          // Körsatib bölmaydigan tur: brauzer (yoki ilova) özi yuklab oladi.
          window.location.replace(downloadHref);
          return;
        }
        const pdfjs = await loadPdfJs();
        doc = await pdfjs.getDocument({
          data: bytes,
          cMapUrl: `${PDFJS_BASE}cmaps/`,
          cMapPacked: true,
          standardFontDataUrl: `${PDFJS_BASE}standard_fonts/`,
        }).promise;
        const sizes: Size[] = [];
        for (let i = 1; i <= doc.numPages; i++) {
          const vp = (await doc.getPage(i)).getViewport({ scale: 1 });
          sizes.push({ w: vp.width, h: vp.height });
        }
        if (!ctrl.signal.aborted) setState({ kind: "pdf", doc, sizes });
      } catch {
        if (!ctrl.signal.aborted) setState({ kind: "error", code: "failed" });
      }
    })();

    return () => {
      ctrl.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      void doc?.destroy();
    };
  }, [src, name, downloadHref]);

  const goBack = useCallback(() => {
    // Ilovada sahifa töğridan-töğri oçilgan bölsa, orqada tarix yöq: bosh sahifaga.
    if (window.history.length > 1) window.history.back();
    else window.location.href = `/${locale}/dashboard`;
  }, [locale]);

  const zoomIdx = ZOOMS.indexOf(zoom);
  const showControls = state.kind === "pdf" || state.kind === "image";

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--surface-2)]">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-2 pt-[env(safe-area-inset-top)] sm:px-4">
        <Button type="button" variant="ghost" size="sm" onClick={goBack} className="shrink-0">
          <Back className="size-5" />
          {t("back")}
        </Button>
        <p className="min-w-0 flex-1 truncate text-center text-sm font-semibold text-[var(--ink)]" title={title}>
          {title}
        </p>
        <Button asChild variant="outline" size="sm" className="shrink-0">
          <a href={downloadHref} aria-label={t("download")}>
            <Download className="size-[18px]" />
            <span className="max-sm:hidden">{t("download")}</span>
          </a>
        </Button>
      </header>

      <main className="flex-1 pb-24">
        {state.kind === "loading" && (
          <div className="flex flex-col items-center gap-3 py-24 text-[var(--ink-3)]" role="status">
            <Loader className="size-7 animate-spin text-[var(--tint)]" aria-hidden />
            <p className="t-small">
              {t("loading")}
              {state.progress != null && ` ${Math.round(state.progress * 100)}%`}
            </p>
          </div>
        )}

        {state.kind === "error" && (
          <div className="mx-auto flex max-w-sm flex-col items-center gap-4 px-4 py-24 text-center">
            <FileAlert className="size-10 text-[var(--ink-3)]" aria-hidden />
            <p className="text-[0.9375rem] text-[var(--ink-2)]">{t(`errors.${state.code}`)}</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={goBack}>
                {t("back")}
              </Button>
              {state.code === "failed" && (
                <Button asChild>
                  <a href={downloadHref}>{t("download")}</a>
                </Button>
              )}
            </div>
          </div>
        )}

        {state.kind === "pdf" && <PdfPages doc={state.doc} sizes={state.sizes} zoom={zoom} />}

        {state.kind === "image" && (
          <div className="overflow-x-auto p-2 sm:p-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- blob URL, next/image kerak emas */}
            <img
              src={state.url}
              alt={title}
              className="mx-auto block h-auto max-w-none bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
              style={{ width: `${Math.round(100 * zoom)}%` }}
            />
          </div>
        )}
      </main>

      {showControls && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex justify-center pb-[max(16px,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-1 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-1 shadow-[0_2px_8px_rgba(0,0,0,0.08)]">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("zoomOut")}
              disabled={zoomIdx <= 0}
              onClick={() => setZoom(ZOOMS[Math.max(0, zoomIdx - 1)])}
            >
              <Minus className="size-[18px]" />
            </Button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="min-w-14 rounded-[8px] px-2 py-1.5 text-center text-sm font-semibold tabular-nums text-[var(--ink)] hover:bg-[var(--surface-2)]"
              aria-label={t("fitWidth")}
            >
              {Math.round(zoom * 100)}%
            </button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("zoomIn")}
              disabled={zoomIdx >= ZOOMS.length - 1}
              onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, zoomIdx + 1)])}
            >
              <Plus className="size-[18px]" />
            </Button>
            {state.kind === "pdf" && <PageCounter sizes={state.sizes} zoom={zoom} />}
          </div>
        </div>
      )}
    </div>
  );
}

/** Sahifalar ustuni: kenglik konteynerga qarab, varaq faqat ekranga yaqinlaşganda çiziladi. */
function PdfPages({ doc, sizes, zoom }: { doc: PDFDocumentProxy; sizes: Size[]; zoom: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(ref);
  const pageWidth = pageCssWidth(width, zoom);

  return (
    <div ref={ref} className="overflow-x-auto px-2 py-3 sm:px-4">
      <div className="flex flex-col items-center" style={{ gap: PAGE_GAP, minWidth: pageWidth || undefined }}>
        {pageWidth > 0 &&
          sizes.map((s, i) => <PdfPage key={i} doc={doc} index={i + 1} cssWidth={pageWidth} aspect={s.h / s.w} />)}
      </div>
    </div>
  );
}

function PdfPage({ doc, index, cssWidth, aspect }: { doc: PDFDocumentProxy; index: number; cssWidth: number; aspect: number }) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(index <= 2);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    // Ekrandan uzoqlaşgan varaq canvas'i böşatiladi: 100 betlik hujjat ham telefonda oçiladi.
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "1200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    if (!near) {
      c.width = 0;
      c.height = 0;
      return;
    }
    let task: RenderTask | null = null;
    let cancelled = false;
    (async () => {
      const page = await doc.getPage(index);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      let scale = (cssWidth / base.width) * dpr;
      const pixels = base.width * base.height * scale * scale;
      if (pixels > MAX_CANVAS_PIXELS) scale *= Math.sqrt(MAX_CANVAS_PIXELS / pixels);
      const vp = page.getViewport({ scale });
      const ctx = c.getContext("2d");
      if (!ctx) return;
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      task = page.render({ canvasContext: ctx, viewport: vp });
      await task.promise.catch(() => undefined);
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [near, cssWidth, doc, index]);

  return (
    <div
      ref={holder}
      data-page={index}
      className="shrink-0 bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08)]"
      style={{ width: cssWidth, height: Math.round(cssWidth * aspect) }}
    >
      <canvas ref={canvas} className="block size-full" />
    </div>
  );
}

/** "3 / 12": ekran örtasidagi varaq raqami (sahifa ölçamlari ma'lum, DOM öqilmaydi). */
function PageCounter({ sizes, zoom }: { sizes: Size[]; zoom: number }) {
  const [current, setCurrent] = useState(1);

  useEffect(() => {
    const onScroll = () => {
      const pages = document.querySelectorAll<HTMLElement>("[data-page]");
      const mid = window.innerHeight / 2;
      let n = 1;
      for (const p of pages) {
        if (p.getBoundingClientRect().top <= mid) n = Number(p.dataset.page);
        else break;
      }
      setCurrent(n);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [sizes, zoom]);

  return (
    <span className="border-l border-[var(--line)] px-3 text-sm tabular-nums text-[var(--ink-2)]">
      {current} / {sizes.length}
    </span>
  );
}

function useContainerWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

function pageCssWidth(containerWidth: number, zoom: number): number {
  if (containerWidth <= 0) return 0;
  return Math.round(Math.min(containerWidth, MAX_PAGE_WIDTH) * zoom);
}

async function loadPdfJs(): Promise<typeof import("pdfjs-dist")> {
  // pdf.js bundler orqali emas, public/ dan statik modul sifatida yuklanadi (scripts/vendor-pdfjs.mjs).
  const url = `${PDFJS_BASE}pdf.min.mjs`;
  const mod = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as typeof import("pdfjs-dist");
  mod.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}pdf.worker.min.mjs`;
  return mod;
}

async function readAll(res: Response, onProgress: (fraction: number | null) => void): Promise<Uint8Array<ArrayBuffer>> {
  const total = Number(res.headers.get("content-length")) || 0;
  if (!res.body) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress(total ? Math.min(1, got / total) : null);
  }
  const out = new Uint8Array(new ArrayBuffer(got));
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

const isPdf = (b: Uint8Array) => b.length > 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46;

function fileNameFrom(disposition: string | null): string | null {
  if (!disposition) return null;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch {
      /* buzilgan kodlaş: oddiy nomga qaytamiz */
    }
  }
  const plain = /filename="([^"]+)"/i.exec(disposition);
  return plain ? plain[1] : null;
}

function lastSegment(src: string): string {
  const path = src.split("?")[0];
  return decodeURIComponent(path.slice(path.lastIndexOf("/") + 1)) || "";
}
