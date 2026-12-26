"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconBuildingStore, IconCheck, IconPhone, IconSearchOff } from "@tabler/icons-react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Input } from "@/components/ui-biib/Input";
import { RowText } from "@/components/ui-biib/Rows";
import { SearchInput } from "@/components/ui-biib/SearchInput";
import { Status } from "@/components/ui-biib/Status";
import { SmoothImage } from "@/components/ui/smooth-image";
import { phoneLinks } from "@/lib/phones";
import { matchesLayoutQuery } from "@/lib/search-layout";
import { approveContractor, rejectContractor } from "@/server/actions/projects";

export type StudioRow = {
  id: string;
  name: string;
  contactPerson: string | null;
  contactPhone: string | null;
  status: string;
  logoUrl: string | null;
  projects: { id: string; name: string }[];
  /** Körib çiqişni kutayotgan bosqiçlar soni. */
  waiting: number;
  /** "3 soat oldin"; `null`: hali kirmagan. */
  lastOnline: string | null;
};

/** Studiya belgisi: logotipi, u bölmasa umumiy belgi. */
export function StudioLogo({ url }: { url: string | null }) {
  return (
    <span aria-hidden className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-[var(--radius-control)] bg-[var(--surface-2)] text-[var(--accent-text)]">
      {url ? <SmoothImage src={url} alt="" className="size-full object-contain p-1" /> : <IconBuildingStore size={22} stroke={1.75} />}
    </span>
  );
}

/** Studiyalar: nomi, loyihalari soni, oxirgi kirişi va qönğiroq tugmasi. Kutayotganlari tepada. */
export function StudioList({ studios }: { studios: StudioRow[] }) {
  const t = useTranslations();
  const [query, setQuery] = useState("");
  const q = query.trim();
  const shown = useMemo(
    () =>
      studios
        .filter((s) => !q || [s.name, s.contactPerson, ...s.projects.map((p) => p.name)].some((text) => text && matchesLayoutQuery(text, q)))
        .sort((a, b) => Number(b.waiting > 0) - Number(a.waiting > 0) || a.name.localeCompare(b.name)),
    [q, studios],
  );

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="sm:max-w-md">
        <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("contractors.search")} aria-label={t("contractors.search")} />
      </div>
      {shown.length === 0 ? (
        <Card>
          <EmptyState icon={IconSearchOff} title={t("contractors.none")} />
        </Card>
      ) : (
        <Card bare className="overflow-hidden px-4 sm:px-5">
          <ul className="split-list">
            {shown.map((s) => (
              <StudioItem key={s.id} s={s} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function StudioItem({ s }: { s: StudioRow }) {
  const t = useTranslations();
  const phone = phoneLinks(s.contactPhone)[0];
  return (
    <li>
      <div className="flex items-center gap-1">
        <Link href={`/contractors/${s.id}`} className="pressable flex min-h-[4.25rem] min-w-0 flex-1 items-center gap-3 py-2.5">
          <StudioLogo url={s.logoUrl} />
          <RowText
            title={s.name}
            sub={[t("contractors.projectsCount", { n: s.projects.length }), s.lastOnline ?? t("contractors.neverOnline").toLowerCase()].join(", ")}
            status={s.waiting > 0 && <Status tone="warning">{t("contractors.inReview")}</Status>}
          />
        </Link>
        {phone && (
          <Button asChild variant="ghost" icon={IconPhone} className="nav-arrow -mr-3 text-[var(--accent-text)]">
            <a href={phone.href} aria-label={t("common.callTo", { phone: phone.label })} />
          </Button>
        )}
      </div>
      {s.status === "pending" && <Approval companyId={s.id} />}
    </li>
  );
}

/** Yangi röyxatdan ötgan studiya: tasdiqlaş yoki sababi bilan rad etiş. */
function Approval({ companyId }: { companyId: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reason, setReason] = useState<string | null>(null);

  function run(action: () => Promise<unknown>) {
    start(async () => {
      try {
        await action();
        toast.success(t("common.saved"));
        router.refresh();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <div className="flex flex-col gap-3 pb-4">
      {reason !== null && <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("contractors.rejectReasonPlaceholder")} aria-label={t("contractors.reasonLabel")} autoFocus />}
      <div className="flex justify-end gap-2">
        {reason === null ? (
          <>
            <Button variant="ghost" disabled={pending} onClick={() => setReason("")}>{t("contractors.reject")}</Button>
            <Button icon={IconCheck} loading={pending} onClick={() => run(() => approveContractor(companyId))}>{t("contractors.approve")}</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" disabled={pending} onClick={() => setReason(null)}>{t("common.cancel")}</Button>
            <Button variant="glass" loading={pending} disabled={!reason.trim()} onClick={() => run(() => rejectContractor(companyId, reason.trim()))}>{t("contractors.reject")}</Button>
          </>
        )}
      </div>
    </div>
  );
}
