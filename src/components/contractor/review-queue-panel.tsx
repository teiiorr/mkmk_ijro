import { getTranslations, getLocale } from "next-intl/server";
import { StudioLogo } from "@/components/contractor/studio-list";
import { Section } from "@/components/ui-biib/Section";
import { Card } from "@/components/ui-biib/Card";
import { Rows, Row, RowText } from "@/components/ui-biib/Rows";
import { Status } from "@/components/ui-biib/Status";
import { formatDate } from "@/lib/dates";

type Stage = { stageId: string; projectId: string; projectName: string; stageName: string; submittedAt: Date | string | null; submittedByName: string | null };
type Group = { studioId: string; studioName: string; studioLogo: string | null; oldestSubmittedAt: Date | string | null; stages: Stage[] };

/** "Sizni kutmoqda" — tashkilot koʻrigini kutayotgan studiya topshiriqlari, eng eskisi birinchi.
 *  BIIB grammatikasi: bitta seksiya, sarlavha + sarhisob meta, ichida qattiq karta va
 *  ajratuvchi qatorlar (quti emas). Butun qator studiya koʻrish ish maydoniga deep-link
 *  qiladi. Navbat boʻsh boʻlsa — null. */
export async function ReviewQueuePanel({ groups }: { groups: Group[] }) {
  if (groups.length === 0) return null;
  const t = await getTranslations();
  const locale = await getLocale();
  const total = groups.reduce((n, g) => n + g.stages.length, 0);
  // Qatorlarni studiyalar boʻyicha tartibda tekis roʻyxatga yoyamiz (eng eski birinchi).
  const items = groups.flatMap((g) =>
    g.stages.map((s) => ({ ...s, studioId: g.studioId, studioName: g.studioName, studioLogo: g.studioLogo })),
  );

  return (
    <Section
      title={t("contractors.reviewQueue.title")}
      meta={<Status tone="warning">{total}</Status>}
    >
      <Card>
        <Rows>
          {items.map((s) => (
            <Row key={s.stageId} href={`/contractors/${s.studioId}?review=${s.projectId}`}>
              <StudioLogo url={s.studioLogo} />
              <RowText
                title={s.projectName}
                sub={[s.stageName, s.studioName, s.submittedByName].filter(Boolean).join(", ")}
                aside={s.submittedAt ? formatDate(s.submittedAt, locale) : undefined}
              />
            </Row>
          ))}
        </Rows>
      </Card>
    </Section>
  );
}
