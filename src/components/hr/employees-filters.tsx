"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Field } from "@/components/ui-biib/Field";
import { FilterPanel } from "@/components/ui-biib/FilterPanel";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { SearchInput } from "@/components/ui-biib/SearchInput";
import { STAFF_POSITIONS } from "@/lib/permissions/positions";

const STATUSES = ["active", "pending", "archived", "blocked"] as const;
const FILTERS = ["departmentId", "position", "status"] as const;

/** Xodimlarni qidiriş va saraş. Tanlov darhol qöllanadi va manzilda saqlanadi. */
export function EmployeesFilters({ departments }: { departments: { id: string; name: string }[] }) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => { if (timer.current) clearTimeout(timer.current); };
  useEffect(() => stop, []);

  function apply(patch: Record<string, string>) {
    const next = new URLSearchParams(window.location.search);
    next.delete("take");
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    start(() => router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false }));
  }

  function search(value: string) {
    setQuery(value);
    stop();
    timer.current = setTimeout(() => apply({ q: value.trim() }), 300);
  }

  return (
    <FilterPanel
      label={t("common.filters")}
      resetLabel={t("common.reset")}
      count={FILTERS.filter((key) => params.get(key)).length}
      onReset={() => apply({ departmentId: "", position: "", status: "" })}
      search={<SearchInput value={query} onChange={(e) => search(e.target.value)} placeholder={t("common.search")} aria-label={t("common.search")} />}
    >
      <Field id="emp-department" label={t("common.department")}>
        {(control) => (
          <NativeSelect {...control} value={params.get("departmentId") ?? ""} onChange={(e) => apply({ departmentId: e.target.value })}>
            <option value="">{t("common.all")}</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </NativeSelect>
        )}
      </Field>
      <Field id="emp-position" label={t("common.position")}>
        {(control) => (
          <NativeSelect {...control} value={params.get("position") ?? ""} onChange={(e) => apply({ position: e.target.value })}>
            <option value="">{t("common.all")}</option>
            {STAFF_POSITIONS.map((p) => <option key={p} value={p}>{t(`positions.${p}`)}</option>)}
          </NativeSelect>
        )}
      </Field>
      <Field id="emp-status" label={t("common.status")}>
        {(control) => (
          <NativeSelect {...control} value={params.get("status") ?? ""} onChange={(e) => apply({ status: e.target.value })}>
            <option value="">{t("common.all")}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </NativeSelect>
        )}
      </Field>
    </FilterPanel>
  );
}
