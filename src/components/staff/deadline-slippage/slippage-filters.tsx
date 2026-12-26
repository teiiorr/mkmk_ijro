"use client";
import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Field } from "@/components/ui-biib/Field";
import { FilterPanel } from "@/components/ui-biib/FilterPanel";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { LiveRegion } from "@/components/ui/live-region";

type Opt = { id: string; name: string };

const KEYS = ["typeId", "studioId", "curatorId"] as const;
type Key = (typeof KEYS)[number];

/** Tur / studiya / kurator filtrlari — har bir oʻzgarish URL'ni yangilaydi, server sahifani qayta hisoblaydi. */
export function SlippageFilters({ types, studios, curators }: { types: Opt[]; studios: Opt[]; curators: Opt[] }) {
  const t = useTranslations("staffX.deadlineSlippage.filters");
  const tf = useTranslations("staffX.paymentsRegister");
  const tc = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const value = (k: Key) => params.get(k) ?? "";

  function apply(next: URLSearchParams) {
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  function set(k: Key, v: string) {
    const next = new URLSearchParams(params.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    apply(next);
  }

  function reset() {
    const next = new URLSearchParams(params.toString());
    for (const k of KEYS) next.delete(k);
    apply(next);
  }

  const field = (key: Key, label: string, all: string, options: Opt[]) => (
    <Field id={`sl-${key}`} label={label}>
      {(control) => (
        <NativeSelect {...control} value={value(key)} onChange={(e) => set(key, e.target.value)}>
          <option value="">{all}</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </NativeSelect>
      )}
    </Field>
  );

  return (
    <>
      <FilterPanel label={tf("filters")} resetLabel={t("reset")} count={KEYS.filter((k) => value(k)).length} onReset={reset}>
        {field("typeId", t("type"), t("allTypes"), types)}
        {field("studioId", t("studio"), t("allStudios"), studios)}
        {field("curatorId", t("curator"), t("allCurators"), curators)}
      </FilterPanel>
      {/* Filtr özgargaç server sahifani qayta hisoblaydi: ekran öqiyçisiga eʼlon. */}
      <LiveRegion>{pending ? tc("loading") : ""}</LiveRegion>
    </>
  );
}
