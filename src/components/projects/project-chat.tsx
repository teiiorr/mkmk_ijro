"use client";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  IconArrowBackUp,
  IconCheck,
  IconChecks,
  IconCopy,
  IconDownload,
  IconFileText,
  IconMessages,
  IconPaperclip,
  IconPencil,
  IconSend2,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImageLightbox } from "@/components/ui/image-lightbox";
import { LiveRegion } from "@/components/ui/live-region";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui-biib/Button";
import { INPUT_CLASS } from "@/components/ui-biib/Input";
import { Line } from "@/components/ui-biib/Line";
import { MENU_ITEM } from "@/components/ui-biib/menu";
import { dayTitle, formatTime, tashkentDayKey } from "@/lib/dates";
import { humanSize } from "@/lib/files/file-kind";
import { compressImage } from "@/lib/images/compress";
import { cn } from "@/lib/utils";
import { deleteProjectMessage, editProjectMessage, postProjectMessage } from "@/server/actions/projects";

type Attachment = { url: string; name: string; size: number; mimeType: string };
export type ChatMessage = {
  id: string;
  content: string;
  createdAt: Date | string;
  userId: string;
  userName: string;
  userAvatarUrl?: string | null;
  attachments?: unknown;
  editedAt?: Date | string | null;
  replyToId?: string | null;
  replyToContent?: string | null;
  replyToUserName?: string | null;
  // Telegram uslubidagi tasdiq uçun: qarama-qarşi tomon xabarni öqiganda örnatiladi.
  // undefined bölsa — manba öqiş ma'lumotini bermaydi, belgisiz körsatiladi.
  readByCuratorAt?: Date | string | null;
  readByContractorAt?: Date | string | null;
};

const isImage = (mimeType: string) => mimeType.startsWith("image/");
const SWIPE_REPLY = 56;

/** Bitta xabar: bosilsa (yoki uzoq bosilsa) amallar oçiladi, çapga surilsa javob yoziladi. */
function MessageRow({
  message: m,
  mine,
  grouped,
  sending,
  readOnly,
  seen,
  onReply,
  onMenu,
  onOpenImage,
}: {
  message: ChatMessage;
  mine: boolean;
  /** Oldingi xabar ham şu odamniki: ismi va rasmi takrorlanmaydi. */
  grouped: boolean;
  sending: boolean;
  readOnly: boolean;
  /** Suhbatdoş köriganmi; maʼlumot bölmasa undefined. */
  seen: boolean | undefined;
  onReply: () => void;
  onMenu: () => void;
  onOpenImage: (images: Attachment[], index: number) => void;
}) {
  const t = useTranslations("projects.chat");
  const [shift, setShift] = useState(0);
  const start = useRef<{ x: number; y: number; swiping: boolean } | null>(null);
  const files = (m.attachments ?? []) as Attachment[];
  const images = files.filter((a) => isImage(a.mimeType));
  const faint = mine ? "opacity-75" : "text-[var(--ink-3)]";

  function onTouchMove(e: React.TouchEvent) {
    if (!start.current || readOnly) return;
    const dx = e.touches[0].clientX - start.current.x;
    const dy = e.touches[0].clientY - start.current.y;
    if (!start.current.swiping && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.5) start.current.swiping = true;
    if (start.current.swiping) setShift(Math.max(-88, Math.min(0, dx)));
  }
  function onTouchEnd() {
    if (shift <= -SWIPE_REPLY) onReply();
    start.current = null;
    setShift(0);
  }
  /** Havola yoki rasm bosilganda yoki matn belgilanganda amallar oçilmaydi. */
  function onClick(e: React.MouseEvent) {
    if (sending || (e.target as HTMLElement).closest("a, button") || window.getSelection()?.toString()) return;
    onMenu();
  }

  return (
    <div id={`m-${m.id}`} className={cn("relative", grouped ? "mt-1" : "mt-4")}>
      {shift < -8 && (
        <span aria-hidden className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--accent-text)]" style={{ opacity: Math.min(1, -shift / SWIPE_REPLY) }}>
          <IconArrowBackUp className="size-5" />
        </span>
      )}
      <div
        onTouchStart={(e) => {
          if (!sending) start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, swiping: false };
        }}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => {
          start.current = null;
          setShift(0);
        }}
        style={{ transform: shift ? `translateX(${shift}px)` : undefined, transition: shift ? "none" : "transform 180ms ease-out", touchAction: "pan-y" }}
        className={cn("flex items-end gap-2", mine && "flex-row-reverse")}
      >
        {!mine && <span className="w-9 shrink-0">{!grouped && <UserAvatar name={m.userName} avatarUrl={m.userAvatarUrl} size="xs" clickable={false} />}</span>}
        <div className="min-w-20 max-w-[82%] sm:max-w-[70%]">
          {!grouped && !mine && <Line className="t-small mb-1 px-1 text-[var(--ink-2)]">{m.userName}</Line>}
          <div
            onClick={onClick}
            onContextMenu={(e) => {
              if (sending) return;
              e.preventDefault();
              onMenu();
            }}
            className={cn(
              "chat-bubble cursor-pointer rounded-[var(--radius-card)] px-3.5 py-2.5 [overflow-wrap:anywhere]",
              mine ? "rounded-br-[var(--radius-s)] bg-[var(--tint)] text-[var(--on-tint)]" : "rounded-bl-[var(--radius-s)] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
              sending && "opacity-70",
            )}
          >
            {m.replyToId && m.replyToContent != null && (
              <button
                type="button"
                onClick={() => document.getElementById(`m-${m.replyToId}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" })}
                className="mb-1.5 block w-full rounded-[var(--radius-s)] border-l-2 border-current py-0.5 pl-2.5 text-left"
              >
                <Line className="t-small font-medium">{m.replyToUserName ?? ""}</Line>
                <Line className={cn("t-small", faint)}>{m.replyToContent.trim() || "…"}</Line>
              </button>
            )}
            {files.map((a, i) =>
              isImage(a.mimeType) ? (
                <button key={i} type="button" onClick={() => onOpenImage(images, images.indexOf(a))} className="mb-1.5 block overflow-hidden rounded-[var(--radius-s)]">
                  <img src={a.url} alt={a.name} loading="lazy" className="max-h-60 object-cover" />
                </button>
              ) : (
                <a key={i} href={a.url} download className="mb-1.5 flex min-h-11 items-center gap-2.5">
                  <IconFileText aria-hidden className="size-6 shrink-0" stroke={1.75} />
                  <span className="min-w-0 flex-1">
                    <Line className="font-medium">{a.name}</Line>
                    <span className={cn("t-small block", faint)}>{humanSize(a.size)}</span>
                  </span>
                  <IconDownload aria-hidden className="size-5 shrink-0" stroke={1.75} />
                </a>
              ),
            )}
            {m.content.trim() && <p className="whitespace-pre-wrap">{m.content}</p>}
            <p className={cn("t-small mt-0.5 flex items-center justify-end gap-1 tabular-nums", faint)}>
              {[m.editedAt && t("edited"), sending ? "…" : formatTime(m.createdAt)].filter(Boolean).join(", ")}
              {mine && !sending && seen !== undefined && (seen ? <IconChecks className="size-4" role="img" aria-label={t("seen")} /> : <IconCheck className="size-4" role="img" aria-label={t("sent")} />)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Loyiha suhbati: xabarlar, fayl biriktiriş, javob, tahrir va öçiriş. */
export function ProjectChat({
  projectId,
  stageId,
  messages,
  currentUserId,
  currentUserName,
  maxBytes = 104857600,
  fill = false,
  readOnly = false,
  canModerate = false,
  viewerIsContractor = false,
}: {
  projectId: string;
  stageId?: string | null;
  messages: ChatMessage[];
  currentUserId: string;
  currentUserName?: string;
  maxBytes?: number;
  /** Ota elementni töldiradi (töliq ekranli suhbat); aks holda belgilangan balandlikdagi blok. */
  fill?: boolean;
  readOnly?: boolean;
  /** Istalgan xabarni öçira oladi (nafaqat özinikini). */
  canModerate?: boolean;
  viewerIsContractor?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const confirm = useConfirm();
  const [, start] = useTransition();
  const [text, setText] = useState("");
  const [staged, setStaged] = useState<{ file: File; preview?: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  // Yuborilayotgan xabar darhol körinadi; server javobi kelgaç öz-özidan haqiqiysiga almaşadi.
  const [all, addDraft] = useOptimistic(messages, (list, draft: ChatMessage) => [...list, draft]);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [menuFor, setMenuFor] = useState<ChatMessage | null>(null);
  const [viewer, setViewer] = useState<{ images: Attachment[]; index: number } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Faqat suhbat oynasi suriladi, sahifa öz joyida qoladi.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [all.length]);
  // Klaviatura oçilsa yoki yozuv maydoni ösa, röyxat qisqaradi: pastdagi xabar körinib qolsin.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    let below = 0;
    const remember = () => { below = list.scrollHeight - list.scrollTop - list.clientHeight; };
    const sizes = new ResizeObserver(() => { list.scrollTop = list.scrollHeight - list.clientHeight - below; });
    remember();
    list.addEventListener("scroll", remember, { passive: true });
    sizes.observe(list);
    return () => {
      list.removeEventListener("scroll", remember);
      sizes.disconnect();
    };
  }, []);
  useEffect(() => () => { if (staged?.preview) URL.revokeObjectURL(staged.preview); }, [staged]);

  const focusInput = () => setTimeout(() => inputRef.current?.focus(), 0);
  const startReply = (m: ChatMessage) => { setReplyTo(m); setEditing(null); setMenuFor(null); focusInput(); };
  const startEdit = (m: ChatMessage) => { setEditing(m); setReplyTo(null); setText(m.content); setMenuFor(null); focusInput(); };
  const cancelCompose = () => { if (editing) setText(""); setReplyTo(null); setEditing(null); };

  async function onFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    let file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (isImage(file.type)) {
      try {
        file = (await compressImage(file)).file;
      } catch {
        /* siqib bölmasa asli yuboriladi */
      }
    }
    if (file.size > maxBytes) return void toast.error(t("projects.chat.fileTooLarge"));
    setStaged({ file, preview: isImage(file.type) ? URL.createObjectURL(file) : undefined });
  }

  async function upload(file: File): Promise<Attachment | null> {
    try {
      const res = await fetch(`/api/files/chat-attachments?${new URLSearchParams({ projectId, name: file.name })}`, {
        method: "POST",
        headers: { "content-type": file.type || "application/octet-stream" },
        body: file,
      });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }

  async function send() {
    const content = text.trim();
    if (editing) {
      if (!content) return;
      const { id } = editing;
      setEditing(null);
      setText("");
      try {
        await editProjectMessage(id, content);
        router.refresh();
      } catch {
        toast.error(t("projects.chat.sendError"));
      }
      return;
    }
    if (!content && !staged) return;

    // Fayl yuklanmasa matn ham, fayl ham joyida qoladi: qayta yuboriş mumkin.
    let attachments: Attachment[] | undefined;
    if (staged) {
      setUploading(true);
      const attachment = await upload(staged.file);
      setUploading(false);
      if (!attachment) return void toast.error(t("projects.chat.uploadError"));
      attachments = [attachment];
      setStaged(null);
    }
    const draft: ChatMessage = {
      id: `optimistic-${Date.now()}`,
      content: content || " ",
      createdAt: new Date(),
      userId: currentUserId,
      userName: currentUserName ?? "",
      attachments: attachments ?? [],
      replyToId: replyTo?.id ?? null,
      replyToContent: replyTo?.content ?? null,
      replyToUserName: replyTo?.userName ?? null,
    };
    setText("");
    setReplyTo(null);
    inputRef.current?.focus();
    start(async () => {
      addDraft(draft);
      try {
        await postProjectMessage({ projectId, ...(stageId ? { stageId } : {}), content: draft.content, attachments, replyToId: draft.replyToId });
      } catch {
        setText((current) => current || content);
        toast.error(t("projects.chat.sendError"));
      }
    });
  }

  async function remove(m: ChatMessage) {
    setMenuFor(null);
    if (!(await confirm({ title: t("projects.chat.deletePrompt"), confirmLabel: t("common.delete"), tone: "danger" }))) return;
    try {
      await deleteProjectMessage(m.id);
      router.refresh();
    } catch {
      toast.error(t("common.error"));
    }
  }
  async function copy(m: ChatMessage) {
    setMenuFor(null);
    try {
      await navigator.clipboard.writeText(m.content);
      toast.success(t("projects.chat.copied"));
    } catch {
      toast.error(t("common.error"));
    }
  }

  const quoted = editing ?? replyTo;
  const words = { today: t("common.today"), yesterday: t("common.yesterday") };

  return (
    <div className={cn("flex flex-col overflow-hidden", fill ? "h-full min-h-0" : "h-[min(32rem,70dvh)] rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)]")}>
      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-5">
        {all.length === 0 && (
          <div className="grid h-full place-items-center">
            <EmptyState compact icon={IconMessages} title={t("projects.chat.noMessages")} />
          </div>
        )}
        {all.map((m, i) => {
          const prev = all[i - 1];
          const day = tashkentDayKey(m.createdAt);
          const newDay = !prev || tashkentDayKey(prev.createdAt) !== day;
          return (
            <div key={m.id}>
              {newDay && <p className="t-small pt-4 text-center text-[var(--ink-3)]">{dayTitle(day, words, locale)}</p>}
              <MessageRow
                message={m}
                mine={m.userId === currentUserId}
                grouped={!newDay && prev.userId === m.userId}
                sending={m.id.startsWith("optimistic-")}
                readOnly={readOnly}
                seen={m.readByCuratorAt === undefined && m.readByContractorAt === undefined ? undefined : !!(viewerIsContractor ? m.readByCuratorAt : m.readByContractorAt)}
                onReply={() => startReply(m)}
                onMenu={() => setMenuFor(m)}
                onOpenImage={(images, index) => setViewer({ images, index })}
              />
            </div>
          );
        })}
      </div>

      <div className={cn("shrink-0 border-t border-[var(--line)] bg-[var(--surface)] px-2 py-2 sm:px-4", fill && "pb-[max(0.5rem,env(safe-area-inset-bottom))]")}>
        {staged && (
          <div className="mb-2 flex items-center gap-3 pl-2">
            {staged.preview ? <img src={staged.preview} alt="" className="size-11 rounded-[var(--radius-s)] object-cover" /> : <IconFileText aria-hidden className="size-6 shrink-0 text-[var(--accent-text)]" stroke={1.75} />}
            <span className="min-w-0 flex-1">
              <Line className="font-medium text-[var(--ink)]">{staged.file.name}</Line>
              <span className="t-small block text-[var(--ink-3)]">{humanSize(staged.file.size)}</span>
            </span>
            <Button iconOnly variant="ghost" icon={IconX} aria-label={t("tasks.attachments.remove")} disabled={uploading} onClick={() => setStaged(null)} />
          </div>
        )}
        {quoted && (
          <div className="mb-2 flex items-center gap-3 pl-2">
            {editing ? <IconPencil aria-hidden className="size-6 shrink-0 text-[var(--accent-text)]" stroke={1.75} /> : <IconArrowBackUp aria-hidden className="size-6 shrink-0 text-[var(--accent-text)]" stroke={1.75} />}
            <span className="min-w-0 flex-1">
              <Line className="t-small font-medium text-[var(--ink)]">{editing ? t("projects.chat.editing") : quoted.userName}</Line>
              <Line className="t-small text-[var(--ink-2)]">{quoted.content.trim() || "…"}</Line>
            </span>
            <Button iconOnly variant="ghost" icon={IconX} aria-label={t("common.cancel")} onClick={cancelCompose} />
          </div>
        )}
        {readOnly ? (
          <p className="py-2 text-center text-[var(--ink-2)]">{t("conversation.readOnly")}</p>
        ) : (
          <div className="flex items-end gap-1.5">
            <input ref={fileRef} type="file" className="hidden" onChange={onFileSelect} />
            {!editing && <Button iconOnly variant="ghost" icon={IconPaperclip} aria-label={t("projects.chat.attach")} disabled={uploading} onClick={() => fileRef.current?.click()} />}
            <textarea
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (!uploading) void send();
                }
                if (e.key === "Escape") cancelCompose();
              }}
              aria-label={t("projects.chat.placeholder")}
              placeholder={t("projects.chat.placeholder")}
              rows={1}
              maxLength={5000}
              className={cn(INPUT_CLASS, "max-h-32 min-h-12 flex-1 resize-none px-4 py-3 [field-sizing:content]")}
            />
            <Button iconOnly icon={IconSend2} aria-label={t("common.send")} loading={uploading} disabled={!text.trim() && !staged} onClick={() => void send()} />
          </div>
        )}
      </div>

      <Dialog open={!!menuFor} onOpenChange={(open) => !open && setMenuFor(null)}>
        {menuFor && (
          <DialogContent className="sm:max-w-sm" aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>{t("common.actions")}</DialogTitle>
            </DialogHeader>
            <div className="-mx-2 flex flex-col">
              {!readOnly && (
                <button type="button" className={MENU_ITEM} onClick={() => startReply(menuFor)}>
                  <IconArrowBackUp className="size-5 text-[var(--ink-3)]" />
                  {t("projects.chat.reply")}
                </button>
              )}
              <button type="button" className={MENU_ITEM} onClick={() => void copy(menuFor)}>
                <IconCopy className="size-5 text-[var(--ink-3)]" />
                {t("projects.chat.copy")}
              </button>
              {!readOnly && menuFor.userId === currentUserId && (
                <button type="button" className={MENU_ITEM} onClick={() => startEdit(menuFor)}>
                  <IconPencil className="size-5 text-[var(--ink-3)]" />
                  {t("projects.chat.edit")}
                </button>
              )}
              {!readOnly && (menuFor.userId === currentUserId || canModerate) && (
                <button type="button" className={cn(MENU_ITEM, "text-[var(--danger)]")} onClick={() => void remove(menuFor)}>
                  <IconTrash className="size-5" />
                  {t("projects.chat.delete")}
                </button>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>

      {viewer && <ImageLightbox images={viewer.images} index={viewer.index} onClose={() => setViewer(null)} onNavigate={(index) => setViewer((v) => v && { ...v, index })} />}
      <LiveRegion>{uploading ? t("common.loading") : ""}</LiveRegion>
    </div>
  );
}
