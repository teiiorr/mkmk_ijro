import { redirect } from "next/navigation";
import { getTranslations, getLocale } from "next-intl/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { externalCompanies } from "@/lib/db/schema";
import { IconCalendarEvent, IconMail, IconMapPin, IconPhone, IconShieldCheck, IconStar, IconUser, IconWorld } from "@tabler/icons-react";
import { StudioLogo } from "@/components/contractor/studio-list";
import { EmptyState } from "@/components/empty-state";
import { InfoRow } from "@/components/projects/info-row";
import { Card } from "@/components/ui-biib/Card";
import { PageHeader } from "@/components/ui-biib/PageHeader";
import { Status, type StatusTone } from "@/components/ui-biib/Status";
import { phoneLinks } from "@/lib/phones";
import { formatDate } from "@/lib/dates";
import { DeveloperCard } from "@/components/settings/developer-card";

/** Studiya profili: aloqa va kompaniya maʼlumotlari. Mavzu va til sozlamalar sahifasida. */
export default async function ContractorProfilePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations();
  const locale = await getLocale();
  const rows = await db
    .select()
    .from(externalCompanies)
    .where(eq(externalCompanies.contactEmail, session.user.email))
    .limit(1);
  const c = rows[0];
  if (!c) return <EmptyState title={t("contractor.profile.noCompany")} />;

  const statusTone: StatusTone = c.status === "approved" ? "success" : c.status === "rejected" ? "danger" : "warning";
  const statusLabel = t(`status.${c.status}` as "status.pending");
  const site = c.website?.replace(/^https?:\/\//, "");

  return (
    <div>
      <PageHeader media={<StudioLogo url={c.logoUrl} />} title={c.name} subtitle={c.specialization ?? undefined} status={<Status tone={statusTone}>{statusLabel}</Status>} />
      <div className="flex min-w-0 flex-col gap-8 lg:gap-12">
        <Card bare className="overflow-hidden px-4 sm:px-5">
          <ul className="split-list">
            {c.contactPerson && <InfoRow icon={IconUser} label={t("contractor.profile.contactPerson")} value={c.contactPerson} />}
            {phoneLinks(c.contactPhone).map((phone) => (
              <InfoRow key={phone.href} icon={IconPhone} label={t("contractor.profile.phone")} value={phone.label} href={phone.href} />
            ))}
            {c.contactEmail && <InfoRow icon={IconMail} label={t("contractor.profile.email")} value={c.contactEmail} href={`mailto:${c.contactEmail}`} />}
            {c.address && <InfoRow icon={IconMapPin} label={t("contractor.profile.address")} value={c.address} />}
            {site && <InfoRow icon={IconWorld} label={t("contractor.profile.website")} value={site} href={`https://${site}`} />}
            {c.rating && <InfoRow icon={IconStar} label={t("contractor.profile.rating")} value={Number(c.rating).toFixed(1).replace(".", ",")} />}
            <InfoRow icon={IconCalendarEvent} label={t("contractor.profile.memberSince")} value={formatDate(c.createdAt as Date, locale)} />
            {c.ndaAcceptedAt && <InfoRow icon={IconShieldCheck} label={t("contractor.nda.title")} value={formatDate(c.ndaAcceptedAt as Date, locale)} />}
          </ul>
          {c.registrationData && <p className="whitespace-pre-line border-t border-[var(--line)] py-4 text-[var(--ink-2)]">{c.registrationData}</p>}
        </Card>
        <DeveloperCard />
      </div>
    </div>
  );
}
