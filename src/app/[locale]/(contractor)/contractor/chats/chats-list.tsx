"use client";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IconMessageCircle, IconSearchOff } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { SmoothImage } from "@/components/ui/smooth-image";
import { Card } from "@/components/ui-biib/Card";
import { IconTile, Row, Rows, RowText } from "@/components/ui-biib/Rows";
import { SearchInput } from "@/components/ui-biib/SearchInput";
import { formatChatTime } from "@/lib/dates";
import { shortName } from "@/lib/names";
import { matchesLayoutQuery } from "@/lib/search-layout";

type Chat = {
  id: string;
  name: string;
  posterUrl: string | null;
  curator: { fullName: string; avatarUrl: string | null } | null;
  lastMessage: { content: string; createdAt: Date | string; userName: string | null } | null;
  unread: number;
};

export function ChatsList({ chats }: { chats: Chat[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const term = q.trim();
    if (!term) return chats;
    return chats.filter((c) => matchesLayoutQuery(c.name, term) || matchesLayoutQuery(c.curator?.fullName ?? "", term));
  }, [q, chats]);

  const preview = (c: Chat) =>
    c.lastMessage
      ? `${c.lastMessage.userName ? `${shortName(c.lastMessage.userName)}: ` : ""}${c.lastMessage.content}`
      : c.curator
        ? `${t("contractor.chats.curator")}: ${shortName(c.curator.fullName)}`
        : t("contractor.chats.noCurator");

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {chats.length > 5 && <SearchInput value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("common.search")} aria-label={t("common.search")} />}
      <Card>
        {shown.length === 0 ? (
          <EmptyState compact icon={IconSearchOff} title={t("common.noResults")} />
        ) : (
          <Rows>
            {shown.map((c) => (
              <Row key={c.id} href={`/contractor/chats/${c.id}`}>
                {c.posterUrl ? (
                  <span className="size-11 shrink-0 overflow-hidden rounded-[var(--radius-control)] bg-[var(--surface-2)]">
                    <SmoothImage src={c.posterUrl} alt="" className="size-full object-cover object-[center_25%]" />
                  </span>
                ) : (
                  <IconTile icon={IconMessageCircle} />
                )}
                <RowText
                  strong={c.unread > 0}
                  title={c.name}
                  sub={preview(c)}
                  aside={
                    <span className="flex flex-col items-end gap-1">
                      {c.lastMessage && <span className="t-small text-[var(--ink-3)]">{formatChatTime(c.lastMessage.createdAt, locale)}</span>}
                      {c.unread > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[var(--tint)] px-1.5 t-small font-semibold text-[var(--on-tint)]">{c.unread > 99 ? "99+" : c.unread}</span>}
                    </span>
                  }
                />
              </Row>
            ))}
          </Rows>
        )}
      </Card>
    </div>
  );
}
