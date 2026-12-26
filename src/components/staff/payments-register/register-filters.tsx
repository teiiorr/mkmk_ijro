"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Field } from "@/components/ui-biib/Field";
import { FilterPanel } from "@/components/ui-biib/FilterPanel";
import { Input } from "@/components/ui-biib/Input";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { SearchInput } from "@/components/ui-biib/SearchInput";

type Opt = { id: string; name: string };

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const FILTER_KEYS = ["status", "studioId", "projectId", "typeId", "from", "to", "contract", "sort"] as const;

/**
 * Reestr filtrlari ("Qoʻllash" tugmasisiz): har bir oʻzgarish URL'ni yangilaydi va
 * server sahifani qayta render qiladi (filtrlash SQL'da). Har qanday oʻzgarish
 * sahifalashni birinchi sahifaga qaytaradi.
 */
export function RegisterFiltersBar({
  studios,
  projects,
  types,
}: {
  studios: Opt[];
  projects: (Opt & { studioId: string | null })[];
  types: Opt[];
}) {
  const t = useTranslations("staffX.paymentsRegister");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = useTransition();
  const [contract, setContract] = useState(params.get("contract") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Kechiktirilgan qidiruv komponent yopilgandan keyin (masalan, boshqa tabga oʻtilganda)
  // URL'ni eski parametrlar bilan qayta yozib yubormasin.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const status = params.get("status") ?? "";
  const studioId = params.get("studioId") ?? "";
  const projectId = params.get("projectId") ?? "";
  const typeId = params.get("typeId") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const sort = params.get("sort") ?? "date";
  const activeCount = [status, studioId, projectId, typeId, from, to, sort !== "date" ? sort : ""].filter(Boolean).length;

  function replace(next: URLSearchParams) {
    next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  /** Joriy URL parametrlari (kechiktirilgan chaqiruvlarda render vaqtidagi eski `params` emas). */
  function liveParams(): URLSearchParams {
    return new URLSearchParams(typeof window !== "undefined" ? window.location.search : params.toString());
  }

  function push(patch: Record<string, string | null>) {
    const next = liveParams();
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === "") next.delete(k);
      else next.set(k, v);
    }
    replace(next);
  }

  function onContractChange(v: string) {
    setContract(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => push({ contract: v.trim() || null }), 400);
  }

  function onMonth(key: "from" | "to", v: string) {
    if (v === "" || MONTH_RE.test(v)) push({ [key]: v || null });
  }

  function reset() {
    if (timer.current) clearTimeout(timer.current);
    setContract("");
    const next = liveParams();
    for (const k of FILTER_KEYS) next.delete(k);
    replace(next);
  }

  // Studiya tanlansa, loyihalar roʻyxati shu studiyaga toraytiriladi.
  const projectOpts = studioId ? projects.filter((p) => p.studioId === studioId) : projects;

  return (
    <FilterPanel
      label={t("filters")}
      resetLabel={t("reset")}
      count={activeCount}
      onReset={reset}
      search={<SearchInput value={contract} onChange={(e) => onContractChange(e.target.value)} placeholder={t("contractSearch")} aria-label={t("contractSearch")} />}
    >
      <Field id="pr-status" label={t("status")}>
        {(control) => (
          <NativeSelect {...control} value={status} onChange={(e) => push({ status: e.target.value || null })}>
            <option value="">{t("allStatuses")}</option>
            <option value="paid">{t("paid")}</option>
            <option value="pending">{t("pending")}</option>
          </NativeSelect>
        )}
      </Field>
      <Field id="pr-studio" label={t("studio")}>
        {(control) => (
          <NativeSelect
            {...control}
            value={studioId}
            onChange={(e) => {
              // Tanlangan loyiha yangi studiyaga tegişli bölmasa, uni ham tozalaymiz.
              const v = e.target.value;
              const keepProject = !v || projects.some((p) => p.id === projectId && p.studioId === v);
              push({ studioId: v || null, projectId: keepProject ? projectId || null : null });
            }}
          >
            <option value="">{t("allStudios")}</option>
            {studios.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Field id="pr-project" label={t("project")}>
        {(control) => (
          <NativeSelect {...control} value={projectId} onChange={(e) => push({ projectId: e.target.value || null })}>
            <option value="">{t("allProjects")}</option>
            {projectOpts.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </NativeSelect>
        )}
      </Field>
      <Field id="pr-type" label={t("type")}>
        {(control) => (
          <NativeSelect {...control} value={typeId} onChange={(e) => push({ typeId: e.target.value || null })}>
            <option value="">{t("allTypes")}</option>
            {types.map((pt) => (
              <option key={pt.id} value={pt.id}>{pt.name}</option>
            ))}
          </NativeSelect>
        )}
      </Field>
      {/* Boşqarilmaydigan maydon + key: brauzerda oy tanlagiçi bölmasa ham yoziş mumkin. */}
      <Field id="pr-from" label={t("fromMonth")}>
        {(control) => <Input {...control} key={`from-${from}`} type="month" defaultValue={from} max={to || undefined} placeholder="YYYY-MM" onChange={(e) => onMonth("from", e.target.value)} />}
      </Field>
      <Field id="pr-to" label={t("toMonth")}>
        {(control) => <Input {...control} key={`to-${to}`} type="month" defaultValue={to} min={from || undefined} placeholder="YYYY-MM" onChange={(e) => onMonth("to", e.target.value)} />}
      </Field>
      <Field id="pr-sort" label={t("sort")}>
        {(control) => (
          <NativeSelect {...control} value={sort} onChange={(e) => push({ sort: e.target.value === "date" ? null : e.target.value })}>
            <option value="date">{t("sortDate")}</option>
            <option value="amount">{t("sortAmount")}</option>
            <option value="project">{t("sortProject")}</option>
          </NativeSelect>
        )}
      </Field>
    </FilterPanel>
  );
}
