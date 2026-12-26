"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconChevronRight } from "@tabler/icons-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SwitchRow } from "@/components/ui/switch-row";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui-biib/Button";
import { Row, Rows, RowText } from "@/components/ui-biib/Rows";
import { SearchInput } from "@/components/ui-biib/SearchInput";
import { matchesLayoutQuery } from "@/lib/search-layout";
import { setUserPermission } from "@/server/actions/permissions";

type Person = { id: string; fullName: string; avatarUrl?: string | null; role: string };
const FIRST = 6;

/** Qöşimça huquqlar: odam tanlanadi, oynada huquqlari yoqiladi yoki öçiriladi. */
export function PermissionsManager({ people, grants: saved, capabilities }: { people: Person[]; grants: Record<string, string[]>; capabilities: { key: string; label: string }[] }) {
  const t = useTranslations();
  const [grants, setGrants] = useState(saved);
  const [search, setSearch] = useState("");
  const [all, setAll] = useState(false);
  const [chosen, setChosen] = useState<Person | null>(null);
  const [, start] = useTransition();
  const has = (id: string, key: string) => (grants[id] ?? []).includes(key);

  const query = search.trim();
  // Huquqi borlar tepada. Tartib saqlangan holatdan olinadi: tugma bosilganda qatorlar sakramaydi.
  const ordered = [...people].sort((a, b) => Number(!!saved[b.id]?.length) - Number(!!saved[a.id]?.length));
  const found = query ? ordered.filter((p) => matchesLayoutQuery(p.fullName, query)) : ordered;
  const shown = all || query ? found : found.slice(0, FIRST);

  const mark = (id: string, key: string, on: boolean) =>
    setGrants((g) => ({ ...g, [id]: on ? [...new Set([...(g[id] ?? []), key])] : (g[id] ?? []).filter((k) => k !== key) }));

  function toggle(id: string, key: string, on: boolean) {
    mark(id, key, on);
    start(async () => {
      try {
        const r = await setUserPermission(id, key, on);
        if (r.ok) return;
        toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found"));
      } catch {
        toast.error(t("common.error"));
      }
      mark(id, key, !on);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {people.length > FIRST && <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("common.search")} aria-label={t("common.search")} />}
      {shown.length === 0 ? (
        <p className="text-[var(--ink-3)]">{t("common.noResults")}</p>
      ) : (
        <Rows>
          {shown.map((p) => {
            const count = (grants[p.id] ?? []).length;
            return (
              <Row key={p.id} onClick={() => setChosen(p)}>
                <UserAvatar name={p.fullName} avatarUrl={p.avatarUrl} size="sm" clickable={false} />
                <RowText title={p.fullName} sub={p.role} aside={count > 0 && count} />
                <IconChevronRight className="size-5 shrink-0 text-[var(--ink-3)]" aria-hidden />
              </Row>
            );
          })}
        </Rows>
      )}
      {shown.length < found.length && (
        <div className="flex justify-end">
          <Button variant="glass" onClick={() => setAll(true)}>{`${t("common.all")}: ${found.length}`}</Button>
        </div>
      )}

      <Dialog open={chosen !== null} onOpenChange={(open) => !open && setChosen(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{chosen?.fullName}</DialogTitle>
            <DialogDescription>{t("owner.permissions.subtitle")}</DialogDescription>
          </DialogHeader>
          {chosen && (
            <Rows>
              {capabilities.map((c) => (
                <SwitchRow key={c.key} label={c.label} checked={has(chosen.id, c.key)} onChange={(on) => toggle(chosen.id, c.key, on)} />
              ))}
            </Rows>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
