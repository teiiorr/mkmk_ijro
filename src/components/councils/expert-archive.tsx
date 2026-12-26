"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  IconFileTypePdf as PdfIcon,
  IconFileTypeDocx as WordIcon,
  IconPhoto as PhotoIcon,
  IconFileText as FileIcon,
  IconPaperclip as Paperclip,
  IconPlus as Plus,
  IconX as X,
} from "@tabler/icons-react";
import { Section } from "@/components/ui-biib/Section";
import { Card } from "@/components/ui-biib/Card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/dates";
import { EXPERT_DOC_CATEGORIES, type ExpertDocCategory } from "@/lib/councils/expert-archive";
import type { ExpertDoc, ExpertSession } from "@/server/queries/expert-archive";
import {
  addExpertSession,
  deleteExpertFile,
  deleteExpertSession,
  setExpertSessionDate,
  uploadExpertFile,
} from "@/server/actions/expert-archive";

// Server amali tanasi next.config.ts'da 30 MB bilan çeklangan (multipart qobiği uçun ozgina zaxira).
const MAX_FILE_BYTES = 30 * 1024 * 1024 - 64 * 1024;

type FileKind = "pdf" | "word" | "image" | "other";
const kindOf = (name: string): FileKind => {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "pdf";
  if (["doc", "docx", "rtf", "odt"].includes(ext)) return "word";
  if (["jpg", "jpeg", "png", "webp", "heic", "gif"].includes(ext)) return "image";
  return "other";
};
const KIND_ICON: Record<FileKind, React.ComponentType<{ className?: string }>> = {
  pdf: PdfIcon, word: WordIcon, image: PhotoIcon, other: FileIcon,
};
const KIND_TONE: Record<FileKind, string> = {
  pdf: "text-[var(--danger)]", word: "text-[var(--info)]", image: "text-[var(--success)]", other: "text-[var(--ink-3)]",
};

function humanSize(b: number | null): string {
  if (b == null) return "";
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toFixed(1)} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
}

/**
 * Ekspertlar kengashi sonlari arxivi: Smeta arxivi kabi raqamli kataklar, lekin loyihalarsiz va
 * tizimning özidan yuritiladi. Son ochilganda hujjatlar turlari böyiça (buyruqlar, bayonlar, ...)
 * alohida bölimlarda turadi; yuritadiganlar har bir bölimga fayl qöşadi, yangi son ochadi.
 */
export function ExpertArchive({ sessions, canManage }: { sessions: ExpertSession[]; canManage: boolean }) {
  const t = useTranslations("kengash.expertDocs");
  const tc = useTranslations();
  const locale = useLocale();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  // null: hech narsa ochilmagan; "new": yangi son formasi; aks holda son id'si.
  const [active, setActive] = useState<string | null>(null);
  const [busy, setBusy] = useState<{ category: ExpertDocCategory; done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const nextNumber = (sessions.at(-1)?.number ?? 0) + 1;
  const [newNumber, setNewNumber] = useState(String(nextNumber));
  const [newDate, setNewDate] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const locked = pending || busy !== null;

  const current = sessions.find((s) => s.id === active) ?? null;
  const last = sessions.at(-1)?.number ?? 0;
  const actionError = (code: string) => tc(`common.actionErrors.${code}` as "common.actionErrors.not_found");
  const dateLabel = (d: string | null) => (d ? formatDate(`${d}T12:00:00+05:00`, locale) : null);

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

  function openNew() {
    setError(null);
    setNewNumber(String(nextNumber));
    setNewDate("");
    setActive(active === "new" ? null : "new");
  }

  function createSession(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const n = Number(newNumber);
    if (!Number.isInteger(n) || n < 1) { setError(actionError("invalid")); return; }
    start(async () => {
      try {
        const r = await addExpertSession({ number: n, heldOn: newDate || null });
        if (!r.ok) { setError(actionError(r.error)); return; }
        setActive(r.id);
      } catch { setError(tc("common.error")); }
    });
  }

  // Fayllar bittadan yuboriladi: har bir sörov hajm çegarasiga sig'adi, bitta faylning xatosi
  // qolganlarini töxtatmaydi; yuklanmaganlari nomi bilan körsatiladi.
  async function upload(sessionId: string, category: ExpertDocCategory, files: File[]) {
    if (files.length === 0) return;
    setError(null);
    const failed: string[] = [];
    let added = 0;
    setBusy({ category, done: 0, total: files.length });
    try {
      for (const [i, file] of files.entries()) {
        if (file.size > MAX_FILE_BYTES) failed.push(`${file.name}: ${actionError("file_too_large")}`);
        else {
          try {
            const r = await uploadExpertFile(sessionId, category, file);
            if (r.ok) added++;
            else failed.push(`${file.name}: ${actionError(r.error)}`);
          } catch {
            failed.push(`${file.name}: ${actionError("upload_failed")}`);
          }
        }
        setBusy({ category, done: i + 1, total: files.length });
      }
    } finally {
      setBusy(null);
    }
    if (added > 0) toast.success(t("filesAdded", { count: added }));
    if (failed.length) setError(failed.join("; "));
  }

  async function removeFile(f: ExpertDoc) {
    const ok = await confirm({ title: t("removeFileConfirm", { name: f.name }), confirmLabel: t("removeFile"), tone: "danger" });
    if (!ok) return;
    setError(null);
    start(async () => {
      try {
        const r = await deleteExpertFile(f.id);
        if (!r.ok) setError(actionError(r.error));
      } catch { setError(tc("common.error")); }
    });
  }

  async function removeSession(s: ExpertSession) {
    const ok = await confirm({ title: t("deleteSessionConfirm", { n: s.number }), confirmLabel: t("deleteSession"), tone: "danger" });
    if (!ok) return;
    setError(null);
    start(async () => {
      try {
        const r = await deleteExpertSession(s.id);
        if (!r.ok) { setError(actionError(r.error)); return; }
        setActive(null);
      } catch { setError(tc("common.error")); }
    });
  }

  function setDate(s: ExpertSession, value: string) {
    setError(null);
    start(async () => {
      try {
        const r = await setExpertSessionDate(s.id, value || null);
        if (!r.ok) setError(actionError(r.error));
      } catch { setError(tc("common.error")); }
    });
  }

  return (
    <Section title={t("title")} meta={last > 0 ? t("subtitle", { last }) : t("subtitleEmpty")}>
      <Card>
        {sessions.length === 0 && !canManage ? (
          <p className="t-small text-[var(--ink-3)]">{t("subtitleEmpty")}</p>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {sessions.map((s) => {
              const empty = s.files.length === 0;
              const isOpen = s.id === active;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={empty && !canManage}
                  onClick={() => { setError(null); setActive(isOpen ? null : s.id); }}
                  aria-expanded={isOpen}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 rounded-[var(--radius-m)] px-2 py-3 text-center transition-colors",
                    isOpen
                      ? "bg-[var(--surface-3)] text-[var(--tint)]"
                      : empty
                        ? "bg-[var(--surface-2)] text-[var(--ink-3)] enabled:hover:bg-[var(--surface-3)] disabled:cursor-default disabled:opacity-55"
                        : "bg-[var(--surface-2)] text-[var(--ink)] hover:bg-[var(--surface-3)]",
                  )}
                >
                  <span className="text-xl font-extrabold tabular-nums leading-none">{s.number}</span>
                  <span className="t-micro leading-tight text-[var(--ink-3)]">
                    {empty ? t("noFiles") : t("filesShort", { n: s.files.length })}
                  </span>
                </button>
              );
            })}
            {canManage && (
              <button
                type="button"
                onClick={openNew}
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
        )}

        {/* Yangi son: raqami (taklif: oxirgisidan keyingi) va ixtiyoriy sana */}
        {active === "new" && canManage && (
          <div ref={panelRef} className="mt-5 scroll-mt-24 border-t border-[var(--line)] pt-4">
          <form onSubmit={createSession}>
            <h3 className="mb-3 text-[1.0625rem] font-bold tracking-tight text-[var(--ink)]">{t("newSession")}</h3>
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex flex-col gap-1.5 t-small text-[var(--ink-2)]">
                {t("number")}
                <Input type="number" min={1} value={newNumber} onChange={(e) => setNewNumber(e.target.value)} className="h-10 w-28" />
              </label>
              <label className="flex flex-col gap-1.5 t-small text-[var(--ink-2)]">
                {t("date")}
                <Input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="h-10 w-[10.5rem]" />
              </label>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={() => setActive(null)} disabled={locked}>{tc("common.cancel")}</Button>
                <Button type="submit" disabled={locked}><Plus className="size-4" /> {t("create")}</Button>
              </div>
            </div>
          </form>
          </div>
        )}

        {/* Ochilgan son: hujjatlar turlari böyiça, har bir bölimga alohida qöşiladi */}
        {current && (
          <div ref={panelRef} className="mt-5 scroll-mt-24 border-t border-[var(--line)] pt-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[1.0625rem] font-bold tracking-tight text-[var(--ink)]">
                {t("numberTitle", { n: current.number })}
                {!canManage && current.heldOn && <span className="ml-2 t-small font-medium text-[var(--ink-3)]">, {dateLabel(current.heldOn)}</span>}
              </h3>
              <div className="flex items-center gap-2">
                {canManage && (
                  <Input
                    type="date"
                    aria-label={t("date")}
                    value={current.heldOn ?? ""}
                    onChange={(e) => setDate(current, e.target.value)}
                    disabled={locked}
                    className="h-9 w-[10.5rem]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setActive(null)}
                  aria-label={t("close")}
                  className="grid size-8 shrink-0 place-items-center rounded-[var(--radius-control)] text-[var(--ink-3)] transition-colors hover:bg-[var(--surface-2)]"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="space-y-5">
              {EXPERT_DOC_CATEGORIES.map((cat) => {
                const files = current.files.filter((f) => f.category === cat);
                if (!canManage && files.length === 0) return null;
                const isBusy = busy?.category === cat;
                return (
                  <div key={cat}>
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-[0.9375rem] font-bold tracking-tight text-[var(--ink)]">
                        {t(`category.${cat}`)}
                        <span className="ml-1.5 font-medium tabular-nums text-[var(--ink-3)]">{files.length}</span>
                      </h4>
                      {canManage && (
                        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--line)] px-3 t-small font-semibold text-[var(--ink-2)] transition-colors hover:border-[var(--line-strong)] hover:text-[var(--ink)] has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50">
                          <Paperclip className="size-4 shrink-0" />
                          {isBusy ? t("uploading", { done: busy.done, total: busy.total }) : t("addFiles")}
                          <input
                            type="file"
                            multiple
                            className="sr-only"
                            disabled={locked}
                            onChange={(e) => {
                              void upload(current.id, cat, Array.from(e.target.files ?? []));
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                    </div>
                    {files.length > 0 ? (
                      <ul className="divide-y divide-[var(--line)]">
                        {files.map((f) => {
                          const kind = kindOf(f.name);
                          const Icon = KIND_ICON[kind];
                          return (
                            <li key={f.id} className="flex items-center gap-3 py-2.5">
                              <Icon className={cn("size-6 shrink-0", KIND_TONE[kind])} />
                              <div className="min-w-0 flex-1">
                                <a
                                  href={f.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="break-words text-sm font-semibold leading-snug text-[var(--ink)] hover:text-[var(--tint)] hover:underline"
                                >
                                  {f.name}
                                </a>
                                {f.size != null && <p className="mt-0.5 t-micro tabular-nums text-[var(--ink-3)]">{humanSize(f.size)}</p>}
                              </div>
                              {canManage && (
                                <button
                                  type="button"
                                  disabled={locked}
                                  onClick={() => removeFile(f)}
                                  aria-label={`${t("removeFile")}: ${f.name}`}
                                  title={t("removeFile")}
                                  className="grid size-8 shrink-0 place-items-center rounded-[var(--radius-control)] text-[var(--ink-3)] transition-colors hover:text-[var(--danger)] disabled:opacity-50"
                                >
                                  <X className="size-4" />
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="t-small text-[var(--ink-3)]">{t("noFilesInCategory")}</p>
                    )}
                  </div>
                );
              })}
            </div>

            {canManage && current.files.length === 0 && (
              <div className="mt-5 border-t border-[var(--line)] pt-3">
                <Button type="button" variant="ghost" size="sm" disabled={locked} onClick={() => removeSession(current)} className="text-[var(--danger)]">
                  {t("deleteSession")}
                </Button>
              </div>
            )}
          </div>
        )}

        {error && <p className="mt-3 text-sm text-[var(--danger)]">{error}</p>}
      </Card>
    </Section>
  );
}
