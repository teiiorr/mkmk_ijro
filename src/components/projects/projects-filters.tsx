"use client";

import { startTransition, useEffect, useOptimistic, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Chips, type ChipItem } from "@/components/ui-biib/Chips";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { SearchInput } from "@/components/ui-biib/SearchInput";

const SORTS = ["created", "name", "deadline", "progress"] as const;

/** Qidiruv, tur va holat. Tanlov darhol qöllanadi, "Qöllaş" tugmasi yöq; tanlov manzilda saqlanadi. */
export function ProjectsFilters({ types, statuses }: { types: ChipItem[]; statuses: ChipItem[] }) {
  const t = useTranslations();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [query, setOptimisticQuery] = useOptimistic(params.toString());
  const current = new URLSearchParams(query);
  const saved = params.get("search") ?? "";
  const [search, setSearch] = useState(saved);

  function apply(key: string, value: string) {
    const next = new URLSearchParams(current);
    if (value) next.set(key, value);
    else next.delete(key);
    startTransition(() => {
      setOptimisticQuery(next.toString());
      router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
    });
  }

  useEffect(() => {
    if (search.trim() === saved) return;
    const id = setTimeout(() => apply("search", search.trim()), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1fr)_15rem_15rem]">
        <div className="col-span-2 lg:col-span-1">
          <SearchInput aria-label={t("common.search")} placeholder={t("projects.searchPlaceholder")} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <NativeSelect aria-label={t("common.status")} value={current.get("status") ?? ""} onChange={(e) => apply("status", e.target.value)}>
          {statuses.map((s) => (
            <option key={s.value} value={s.value}>{s.value ? `${s.label} (${s.count})` : s.label}</option>
          ))}
        </NativeSelect>
        <NativeSelect aria-label={t("projects.sort.label")} value={current.get("sort") ?? "created"} onChange={(e) => apply("sort", e.target.value === "created" ? "" : e.target.value)}>
          {SORTS.map((sort) => (
            <option key={sort} value={sort}>{t(`projects.sort.${sort}` as "projects.sort.name")}</option>
          ))}
        </NativeSelect>
      </div>
      <Chips label={t("projects.filters.type")} items={types} value={current.get("typeId") ?? ""} onChange={(value) => apply("typeId", value)} />
    </div>
  );
}
