"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPaperclip as Paperclip, IconPlus as Plus, IconX as X } from "@tabler/icons-react";
import { signSmetaDocForWord } from "@/server/actions/smeta-docs";
import { addSmetaSession, deleteSmetaFile, deleteSmetaSession, setSmetaSessionDate } from "@/server/actions/smeta-archive";
import { Section } from "@/components/ui-biib/Section";
import { Card } from "@/components/ui-biib/Card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/i18n/navigation";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/dates";
import { SMETA_MANIFEST, smetaDocKind } from "@/lib/smeta-docs/manifest";
import { Poster, SmetaStatusControl } from "@/components/councils/smeta-projects";
import { NewSmetaSessionForm, SmetaDocRow, humanSize, smetaFileUrl, type SmetaDocFile } from "@/components/councils/smeta-docs-parts";
import type { SmetaCommissionProject } from "@/server/queries/smeta-commission";
import type { SmetaArchive } from "@/server/queries/smeta-archive";

type Item = {
  n: number;
  /** Manifestdagi tayyor yozuv ("2026-yil 2-sentyabr"); yöq bölsa heldOn'dan formatlanadi. */
  dateLabel: string | null;
  heldOn: string | null;
  fromManifest: boolean;
  files: SmetaDocFile[];
};

// Manifest (1–30, özgarmas) + tizimdan qöşilgan sonlar va fayllar + faqat loyihasi bor sonlar.
function mergeItems(archive: SmetaArchive, projectNumbers: number[]): Item[] {
  const byNumber = new Map<number, Item>();
  for (const it of SMETA_MANIFEST.items) {
    byNumber.set(it.n, { n: it.n, dateLabel: it.dateLabel, heldOn: null, fromManifest: true, files: [...it.files] });
  }
  const ensure = (n: number) => {
    let it = byNumber.get(n);
    if (!it) {
      it = { n, dateLabel: null, heldOn: null, fromManifest: false, files: [] };
      byNumber.set(n, it);
    }
    return it;
  };
  for (const s of archive.sessions) ensure(s.number).heldOn = s.heldOn;
  for (const f of archive.files) {
    ensure(f.number).files.push({ id: f.docId, name: f.name, kind: smetaDocKind(f.name), size: f.size ?? 0, sealed: false, dbId: f.id });
  }
  for (const n of projectNumbers) ensure(n);
  return [...byNumber.values()].sort((a, b) => a.n - b.n);
}

const UPLOAD_ERRORS = new Set(["file_too_large", "file_empty", "ext_forbidden", "invalid", "forbidden"]);

/**
 * Smeta komissiyasi sonlari arxivi: har bir son bitta oyna-kartadagi raqamli katakda; sonni
 * bosganda AVVAL shu sonda koʻrib chiqilgan loyihalar, SOʻNG hujjatlari ochiladi. 1–30-sonlar
 * manifestdan; yuritadiganlar yangi son ochadi va istalgan songa fayl qöşadi.
 */
export function SmetaDocs({
  projectsByNumber = {},
  archive,
  canManage = false,
  maxBytes,
}: {
  /** Son raqami boʻyicha komissiya loyihalari (kengash sahifasidan). */
  projectsByNumber?: Record<number, SmetaCommissionProject[]>;
  archive: SmetaArchive;
  canManage?: boolean;
  maxBytes: number;
}) {
  const t = useTranslations("kengash.smetaDocs");
  const tc = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  // null: hech narsa ochilmagan; "new": yangi son formasi; aks holda son raqami.
  const [active, setActive] = useState<number | "new" | null>(null);
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const locked = pending || busy !== null;

  const items = useMemo(
    () => mergeItems(archive, Object.keys(projectsByNumber).map(Number)),
    [archive, projectsByNumber],
  );
  const last = items.at(-1)?.n ?? 0;
  const current = typeof active === "number" ? items.find((i) => i.n === active) ?? null : null;
  const sonProjects = current ? projectsByNumber[current.n] ?? [] : [];
  const actionError = (code: string) => tc(`common.actionErrors.${code}` as "common.actionErrors.not_found");
  const dateOf = (it: Item) => it.dateLabel ?? (it.heldOn ? formatDate(`${it.heldOn}T12:00:00+05:00`, locale) : null);

  // Son ochilganda panel koʻrinishga keltiriladi.
  useEffect(() => {
    if (active !== null) panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [active]);

  // Yuklaş tugamaguncha sahifani yopiş qolgan fayllarni yöqotadi: brauzer ogohlantiradi.
  const uploading = busy !== null;
  useEffect(() => {
    if (!uploading) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);

  function toggle(next: number | "new") {
    setError(null);
    setActive(active === next ? null : next);
  }

  async function openInWord(f: SmetaDocFile) {
    // Word ish stoli ilovasi faylni oʻz jarayonida yuklaydi (cookie yoʻq) — shu faylga
    // imzolangan qisqa muddatli token olamiz. "ofv" — koʻrish uchun ochish.
    const token = await signSmetaDocForWord(f.id);
    const q = token ? `?t=${encodeURIComponent(token)}` : "";
    window.location.assign(`ms-word:ofv|u|${window.location.origin}${smetaFileUrl(f)}${q}`);
  }

  function run(action: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) {
    setError(null);
    start(async () => {
      try {
        const r = await action();
        if (!r.ok) { setError(actionError(r.error ?? "invalid")); return; }
        after?.();
      } catch { setError(tc("common.error")); }
    });
  }

  function createSession(n: number, heldOn: string | null) {
    if (!Number.isInteger(n) || n < 1) { setError(actionError("invalid")); return; }
    run(() => addSmetaSession({ number: n, heldOn }), () => setActive(n));
  }

  // Fayllar bittadan, oqim bilan yuboriladi: bitta faylning xatosi qolganlarini töxtatmaydi,
  // yuklanmaganlari nomi bilan körsatiladi.
  async function upload(n: number, files: File[]) {
    if (files.length === 0) return;
    setError(null);
    const failed: string[] = [];
    let added = 0;
    setBusy({ done: 0, total: files.length });
    try {
      for (const [i, file] of files.entries()) {
        if (file.size > maxBytes) {
          failed.push(`${file.name}: ${actionError("file_too_large")} (${humanSize(maxBytes)})`);
        } else {
          try {
            const qs = new URLSearchParams({ number: String(n), name: file.name });
            const res = await fetch(`/api/files/smeta-docs?${qs}`, {
              method: "POST",
              headers: { "content-type": file.type || "application/octet-stream" },
              body: file,
            });
            if (res.ok) added++;
            else {
              const body = (await res.json().catch(() => ({}))) as { error?: string };
              failed.push(`${file.name}: ${actionError(UPLOAD_ERRORS.has(body.error ?? "") ? body.error! : "upload_failed")}`);
            }
          } catch {
            failed.push(`${file.name}: ${actionError("upload_failed")}`);
          }
        }
        setBusy({ done: i + 1, total: files.length });
      }
    } finally {
      setBusy(null);
    }
    if (added > 0) {
      toast.success(t("filesAdded", { count: added }));
      router.refresh();
    }
    if (failed.length) setError(failed.join("; "));
  }

  async function removeFile(f: SmetaDocFile) {
    if (!f.dbId) return;
    const id = f.dbId;
    const yes = await confirm({ title: t("removeFileConfirm", { name: f.name }), confirmLabel: t("removeFile"), tone: "danger" });
    if (yes) run(() => deleteSmetaFile(id));
  }

  async function removeSession(n: number) {
    const yes = await confirm({ title: t("deleteSessionConfirm", { n }), confirmLabel: t("deleteSession"), tone: "danger" });
    if (yes) run(() => deleteSmetaSession(n), () => setActive(null));
  }

  return (
    <Section title={t("title")} meta={t("subtitle", { last })}>
      <Card>
        {/* Raqamli kataklar: 1 dan oxirgigacha. Bosilganda fayllari pastda ochiladi. */}
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
          {items.map((it) => {
            const empty = it.files.length === 0 && !projectsByNumber[it.n]?.length;
            const isOpen = it.n === active;
            return (
              <button
                key={it.n}
                type="button"
                disabled={empty && !canManage}
                onClick={() => toggle(it.n)}
                aria-expanded={isOpen}
                title={it.files.length === 0 ? t("noFiles") : t("filesCount", { n: it.files.length })}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-[var(--radius-m)] px-2 py-3 text-center transition-colors",
                  isOpen
                    ? "bg-[var(--surface-3)] text-[var(--tint)]"
                    : empty
                      ? "bg-[var(--surface-2)] text-[var(--ink-3)] enabled:hover:bg-[var(--surface-3)] disabled:cursor-default disabled:opacity-55"
                      : "bg-[var(--surface-2)] text-[var(--ink)] hover:bg-[var(--surface-3)]",
                )}
              >
                <span className="text-xl font-extrabold tabular-nums leading-none">{it.n}</span>
                <span className="t-micro leading-tight text-[var(--ink-3)]">
                  {it.files.length === 0 ? t("noFiles") : t("filesShort", { n: it.files.length })}
                </span>
              </button>
            );
          })}
          {canManage && (
            <button
              type="button"
              onClick={() => toggle("new")}
              aria-expanded={active === "new"}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-[var(--radius-m)] border border-dashed border-[var(--line-strong)] px-2 py-3 text-center text-[var(--ink-2)] transition-colors hover:text-[var(--ink)]",
                active === "new" && "bg-[var(--surface-3)] text-[var(--tint)]",
              )}
            >
              <Plus className="size-5" />
              <span className="t-micro leading-tight">{t("newSession")}</span>
            </button>
          )}
        </div>

        {active === "new" && canManage && (
          <div ref={panelRef} className="mt-5 scroll-mt-24 border-t border-[var(--line)] pt-4">
            <NewSmetaSessionForm suggested={last + 1} disabled={locked} onCancel={() => setActive(null)} onSubmit={createSession} />
          </div>
        )}

        {/* Bosilgan son — bir xil karta ichida, ajratuvchi chiziq bilan: avval loyihalar, soʻng hujjatlar */}
        {current && (
          <div ref={panelRef} className="mt-5 scroll-mt-24 border-t border-[var(--line)] pt-4">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
                <h3 className="font-[family-name:var(--font-ui)] text-[1.0625rem] font-bold tracking-tight text-[var(--ink)]">
                  {t("numberTitle", { n: current.n })}
                  {(!canManage || current.dateLabel) && dateOf(current) && (
                    <span className="ml-2 t-small font-medium text-[var(--ink-3)]">, {dateOf(current)}</span>
                  )}
                </h3>
                {/* Manifestda sanasi yozilmagan sonlarga sana qöyiş mumkin */}
                {canManage && !current.dateLabel && (
                  <Input
                    type="date"
                    aria-label={t("date")}
                    value={current.heldOn ?? ""}
                    onChange={(e) => run(() => setSmetaSessionDate(current.n, e.target.value || null))}
                    disabled={locked}
                    className="h-9 w-[10.5rem]"
                  />
                )}
              </div>
              <button
                  type="button"
                  onClick={() => setActive(null)}
                  aria-label={t("close")}
                className="grid size-8 shrink-0 place-items-center rounded-[var(--radius-control)] text-[var(--ink-3)] transition-colors hover:bg-[var(--surface-2)] active:scale-95"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Loyihalar — shu sonda koʻrib chiqilgan */}
            {sonProjects.length > 0 && (
              <div className="mb-5">
                <h4 className="mb-1.5 font-[family-name:var(--font-ui)] text-[0.9375rem] font-bold tracking-tight text-[var(--ink)]">
                  {t("projectsHeading")}
                </h4>
                <ul className="divide-y divide-[var(--line)]">
                  {sonProjects.map((p) => (
                    <li key={p.id} className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {(p.posterUrl || p.projectId) && (
                          <div className="w-10 shrink-0 sm:w-12">
                            <Poster url={p.posterUrl} name={p.name} />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          {p.projectId ? (
                            <Link href={`/projects/${p.projectId}`} className="break-words text-sm font-semibold leading-snug text-[var(--ink)] hover:text-[var(--tint)] hover:underline">
                              {p.name}
                            </Link>
                          ) : (
                            <p className="break-words text-sm font-semibold leading-snug text-[var(--ink)]">{p.name}</p>
                          )}
                          {p.info && <p className="mt-0.5 break-words t-small leading-snug text-[var(--ink-2)]">{p.info}</p>}
                        </div>
                      </div>
                      <div className="shrink-0 self-end sm:self-center">
                        <SmetaStatusControl id={p.id} status={p.status} canManage={canManage} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Hujjatlar */}
            {(current.files.length > 0 || canManage) && (
              <>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-[family-name:var(--font-ui)] text-[0.9375rem] font-bold tracking-tight text-[var(--ink)]">
                    {t("docsHeading")}
                    <span className="ml-1.5 font-medium tabular-nums text-[var(--ink-3)]">{current.files.length}</span>
                  </h4>
                  {canManage && (
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--line)] px-3 t-small font-semibold text-[var(--ink-2)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--ink)] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
                      <Paperclip className="size-4 shrink-0" />
                      {busy ? t("uploading", { done: busy.done, total: busy.total }) : t("addFiles")}
                      <input
                        type="file"
                        multiple
                        className="sr-only"
                        disabled={locked}
                        onChange={(e) => {
                          void upload(current.n, Array.from(e.target.files ?? []));
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
                {current.files.length > 0 ? (
                  <ul className="divide-y divide-[var(--line)]">
                    {current.files.map((f) => (
                      <SmetaDocRow
                        key={f.id}
                        file={f}
                        onOpenWord={openInWord}
                        onRemove={canManage && f.dbId ? removeFile : undefined}
                        disabled={locked}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="t-small text-[var(--ink-3)]">{t("noDocsYet")}</p>
                )}
              </>
            )}

            {canManage && !current.fromManifest && current.files.length === 0 && sonProjects.length === 0 && (
              <div className="mt-5 border-t border-[var(--line)] pt-3">
                <Button type="button" variant="ghost" size="sm" disabled={locked} onClick={() => removeSession(current.n)} className="text-[var(--danger)]">
                  {t("deleteSession")}
                </Button>
              </div>
            )}
          </div>
        )}

        {error && <p className="mt-3 break-words text-sm text-[var(--danger)]">{error}</p>}
      </Card>
    </Section>
  );
}
