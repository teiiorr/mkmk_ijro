import { getLocale, getTranslations } from "next-intl/server";
import { getTeamStandups } from "@/server/queries/standup";
import { localizeName, shortName } from "@/lib/names";
import { Card } from "@/components/ui-biib/Card";
import { ReportHeader } from "@/components/staff/weekly-brief/report-header";
import { Section } from "@/components/ui-biib/Section";
import { UserAvatar } from "@/components/ui/user-avatar";
import { EmptyState } from "@/components/empty-state";
import { IconClipboardText } from "@tabler/icons-react";
import { Line } from "@/components/ui-biib/Line";

/** Rahbarlar uchun: butun jamoaning bugungi kunlik hisobotlari (kim topshirdi, toʻsiqlar). */
export default async function StandupTeamPage() {
  const t = await getTranslations("staffX.standupTeam");
  const locale = await getLocale();
  const rows = await getTeamStandups();
  const submitted = rows.filter((r) => r.submittedAt);
  const missing = rows.filter((r) => !r.submittedAt);

  const block = (label: string, value: string | null) =>
    value ? (
      <div className="min-w-0">
        <p className="t-small text-[var(--ink-3)]">{label}</p>
        <p className="whitespace-pre-wrap text-[var(--ink)] [overflow-wrap:anywhere]">{value}</p>
      </div>
    ) : null;
  const person = (r: (typeof rows)[number]) => {
    const name = shortName(localizeName(r.fullName, locale));
    return (
      <>
        <UserAvatar name={name} avatarUrl={r.avatarUrl} size="sm" clickable={false} />
        <Line still className="flex-1 font-semibold text-[var(--ink)]">{name}</Line>
      </>
    );
  };

  return (
    <div>
      <ReportHeader />
      <div className="flex min-w-0 flex-col gap-8">
        <Section title={t("submittedCount", { done: submitted.length, total: rows.length })}>
          {submitted.length === 0 ? (
            <Card>
              <EmptyState compact icon={IconClipboardText} title={t("empty")} />
            </Card>
          ) : (
            <div className="stagger flex flex-col gap-3">
              {submitted.map((r) => (
                <Card key={r.userId} className="flex flex-col gap-4">
                  <div className="flex min-w-0 items-center gap-3">{person(r)}</div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {block(t("doneYesterday"), r.doneYesterday)}
                    {block(t("plannedToday"), r.plannedToday)}
                    {block(t("blockers"), r.blockers)}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Section>

        {missing.length > 0 && (
          <Section title={t("notSubmittedYet")} meta={missing.length}>
            <Card bare className="overflow-hidden px-4 sm:px-5">
              <ul className="split-list">
                {missing.map((r) => (
                  <li key={r.userId} className="flex min-h-16 items-center gap-3 py-2">{person(r)}</li>
                ))}
              </ul>
            </Card>
          </Section>
        )}
      </div>
    </div>
  );
}
