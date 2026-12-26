import { getLocale, getTranslations } from "next-intl/server";
import { Row, Rows, RowText } from "@/components/ui-biib/Rows";
import { UserAvatar } from "@/components/ui/user-avatar";
import { auditLabel } from "@/lib/audit-labels";
import { formatShortDate, formatTime, tashkentDayKey } from "@/lib/dates";
import { localizeName } from "@/lib/names";
import type { AuditRow } from "@/server/queries/audit";

/** Jurnal: nima qilindi va nimada, ostida kim, öngda soati (bugungi bölmasa, sanasi ham). */
export async function AuditRows({ rows, subjects }: { rows: AuditRow[]; subjects: Map<string, string> }) {
  const [t, locale] = await Promise.all([getTranslations("audit"), getLocale()]);
  const today = tashkentDayKey(new Date());
  return (
    <Rows>
      {rows.map((r) => {
        const label = auditLabel(r.action);
        const subject = r.entityId && r.entityId !== r.userId ? subjects.get(r.entityId) : null;
        const who = r.userName ? localizeName(r.userName, locale) : t("system");
        return (
          <Row key={r.id}>
            <UserAvatar name={who} avatarUrl={r.userAvatarUrl} size="sm" clickable={false} />
            <RowText
              title={[label ? t(`actions.${label}`) : r.action, subject].filter(Boolean).join(": ")}
              sub={[who, tashkentDayKey(r.createdAt) !== today && formatShortDate(r.createdAt, locale)].filter(Boolean).join(", ")}
              aside={<span className="t-small text-[var(--ink-3)]" title={r.ipAddress ?? undefined}>{formatTime(r.createdAt)}</span>}
            />
          </Row>
        );
      })}
    </Rows>
  );
}
