"use client";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconCheck, IconCopy, IconKey } from "@tabler/icons-react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui-biib/Button";
import { Row, Rows, RowText } from "@/components/ui-biib/Rows";
import { SearchInput } from "@/components/ui-biib/SearchInput";
import { matchesLayoutQuery } from "@/lib/search-layout";
import { resetEmployeePassword } from "@/server/actions/employees";

type Account = { id: string; fullName: string; email: string; avatarUrl?: string | null; role: string };
// Uzun röyxat çiqarilmaydi: egasi bitta odamni ismi yoki poçtasi bilan qidiradi.
const MAX_RESULTS = 8;

/** Parolni vaqtinçalik parolga almaştiriş. Yangi parol faqat şu yerda, bir marta körsatiladi. */
export function PasswordReset({ accounts }: { accounts: Account[] }) {
  const t = useTranslations("owner.passwordReset");
  const tr = useTranslations();
  const confirm = useConfirm();
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<{ account: Account; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const query = search.trim();
  const matches = query.length < 2 ? [] : accounts.filter((a) => matchesLayoutQuery(a.fullName, query) || a.email.toLowerCase().includes(query.toLowerCase())).slice(0, MAX_RESULTS);

  async function reset(account: Account) {
    if (!(await confirm({ title: t("confirmTitle"), description: t("confirmText", { name: account.fullName }), confirmLabel: t("action"), tone: "danger" }))) return;
    start(async () => {
      try {
        const r = await resetEmployeePassword(account.id);
        if (!r.ok) { toast.error(tr(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        setCopied(false);
        setResult({ account, password: r.password });
        setSearch("");
      } catch {
        toast.error(tr("common.error"));
      }
    });
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Clipboard API faqat HTTPS'da işlaydi: aks holda parolni qölda belgilab olişadi.
      toast.error(t("copyFailed"));
    }
  }

  if (result) {
    return (
      <div className="rise-in flex flex-col gap-4">
        <Rows>
          <Row>
            <UserAvatar name={result.account.fullName} avatarUrl={result.account.avatarUrl} size="sm" clickable={false} />
            <RowText title={result.account.fullName} sub={result.account.email} />
          </Row>
        </Rows>
        <code aria-label={t("newPassword")} className="select-all rounded-[var(--radius-control)] bg-[var(--surface-2)] px-4 py-4 text-center font-mono text-xl text-[var(--ink)]">
          {result.password}
        </code>
        <p className="text-[var(--ink-2)]">{t("resultHint")}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setResult(null)}>{t("done")}</Button>
          <Button icon={copied ? IconCheck : IconCopy} onClick={() => void copy(result.password)}>{copied ? t("copied") : t("copy")}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[var(--ink-2)]">{t("subtitle")}</p>
      <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("searchPlaceholder")} disabled={pending} />
      {query.length >= 2 && matches.length === 0 && <p className="text-[var(--ink-3)]">{t("noMatches")}</p>}
      {matches.length > 0 && (
        <Rows>
          {matches.map((a) => (
            <Row key={a.id} onClick={() => void reset(a)}>
              <UserAvatar name={a.fullName} avatarUrl={a.avatarUrl} size="sm" clickable={false} />
              <RowText title={a.fullName} sub={`${a.role}, ${a.email}`} />
              <IconKey className="size-5 shrink-0 text-[var(--ink-3)]" aria-hidden />
            </Row>
          ))}
        </Rows>
      )}
    </div>
  );
}
