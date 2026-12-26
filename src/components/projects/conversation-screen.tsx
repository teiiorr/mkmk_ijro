"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { IconArrowRight, IconMovie } from "@tabler/icons-react";
import { ProjectChat, type ChatMessage } from "@/components/projects/project-chat";
import { BackButton } from "@/components/ui/back-button";
import { SmoothImage } from "@/components/ui/smooth-image";
import { Button } from "@/components/ui-biib/Button";
import { Chips } from "@/components/ui-biib/Chips";
import { Line } from "@/components/ui-biib/Line";
import { markProjectRead } from "@/server/actions/projects";

const noSubscription = () => () => {};

/** Bir suhbat kanali: umumiy (stageId=null) yoki bitta bosqiç. */
export type Channel = { stageId: string | null; label: string; messages: ChatMessage[] };

/**
 * Töliq ekranli suhbat: tepada orqaga, loyiha nomi va iştirokçilar, ostida bosqiç tanlovi.
 * document.body ga çiqariladi: sahifa animatsiyasi fixed joylaşuvni buzmasin.
 */
export function ConversationScreen({
  title,
  avatarUrl,
  backHref,
  members,
  openHref,
  projectId,
  channels,
  ...chat
}: {
  title: string;
  avatarUrl?: string | null;
  backHref: string;
  /** Iştirokçilarning ismlari. */
  members: string[];
  openHref?: string;
  projectId: string;
  channels: Channel[];
  currentUserId: string;
  currentUserName?: string;
  maxBytes?: number;
  readOnly?: boolean;
  canModerate?: boolean;
  viewerIsContractor?: boolean;
}) {
  const t = useTranslations();
  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);
  const [selected, setSelected] = useState("general");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    markProjectRead(projectId).catch(() => {});
  }, [projectId]);

  // iPhone klaviaturasi fixed oynani kiçraytirmaydi: balandlik ekranning körinib turgan qismiga moslanadi.
  useEffect(() => {
    const view = window.visualViewport;
    const root = rootRef.current;
    if (!view || !root) return;
    const fit = () => {
      if (view.scale > 1.01) return;
      root.style.height = `${view.height}px`;
      root.style.top = `${view.offsetTop}px`;
    };
    fit();
    view.addEventListener("resize", fit);
    view.addEventListener("scroll", fit);
    return () => {
      view.removeEventListener("resize", fit);
      view.removeEventListener("scroll", fit);
    };
  }, [mounted]);

  if (!mounted) return null;
  const keyOf = (c: Channel) => c.stageId ?? "general";
  const channel = channels.find((c) => keyOf(c) === selected) ?? channels[0];

  return createPortal(
    <div ref={rootRef} className="fixed inset-x-0 top-0 z-header flex h-dvh flex-col bg-[var(--bg)]">
      <header className="shrink-0 border-b border-[var(--line)] bg-[var(--surface)] px-2 pt-[env(safe-area-inset-top)] [--page-pad:8px] sm:px-4 sm:[--page-pad:16px]">
        <div className="flex h-16 items-center gap-2">
          <BackButton fallbackHref={backHref} />
          <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-[var(--radius-control)] bg-[var(--surface-2)] text-[var(--accent-text)]">
            {avatarUrl ? <SmoothImage src={avatarUrl} alt="" className="size-full object-cover object-[center_25%]" /> : <IconMovie aria-hidden className="size-6" stroke={1.75} />}
          </span>
          <div className="min-w-0 flex-1">
            <Line still as="h1" className="t-h4 text-[var(--ink)]">{title}</Line>
            {members.length > 0 && <Line className="t-small text-[var(--ink-2)]">{members.join(", ")}</Line>}
          </div>
          {openHref && (
            <Button asChild variant="glass" icon={IconArrowRight} iconPosition="end" className="btn-compact">
              <Link href={openHref} aria-label={t("contractor.chats.openProject")}>
                <span className="btn-text">{t("contractor.chats.openProject")}</span>
              </Link>
            </Button>
          )}
        </div>
        {channels.length > 1 && (
          <div className="pb-2.5">
            <Chips label={t("conversation.channels")} value={keyOf(channel)} onChange={setSelected} items={channels.map((c) => ({ value: keyOf(c), label: c.label, count: c.messages.length }))} />
          </div>
        )}
      </header>
      <div className="min-h-0 flex-1">
        <ProjectChat key={keyOf(channel)} fill projectId={projectId} stageId={channel.stageId} messages={channel.messages} {...chat} />
      </div>
    </div>,
    document.body,
  );
}
