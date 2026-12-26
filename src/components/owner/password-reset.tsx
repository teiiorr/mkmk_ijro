"use client";
import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconCopy as Copy, IconCheck as Check, IconKey as Key, IconSearch as Search } from "@tabler/icons-react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { resetEmployeePassword } from "@/server/actions/employees";
import { matchesLayoutQuery } from "@/lib/search-layout";

type Account = {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  positionLabel: string;
};

// Uzun röyxatni to'liq çiqarmaymiz: egasi odatda bitta odamni ismi yoki poçtasi bilan qidiradi.
const MAX_RESULTS = 8;

/**
 * Egasi paneli: istalgan hisobning parolini vaqtinçalik parolga almaştiriş. Yangi parol
 * faqat şu yerda, bir marta körsatiladi; sahifa yangilansa qayta çiqmaydi.
 */
export function PasswordReset({ accounts }: { accounts: Account[] }) {
  const t = useTranslations();
  const confirm = useConfirm();
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, start] = useTransition();
  const [result, setResult] = useState<{ account: Account; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const matches = useMemo(() => {
    const q = search.trim();
    if (q.length < 2) return [];
    return accounts
      .filter((a) => matchesLayoutQuery(a.fullName, q) || a.email.toLowerCase().includes(q.toLowerCase()))
      .slice(0, MAX_RESULTS);
  }, [accounts, search]);

  async function reset(a: Account) {
    const okToGo = await confirm({
      title: t("owner.passwordReset.confirmTitle"),
      description: t("owner.passwordReset.confirmText", { name: a.fullName }),
      confirmLabel: t("owner.passwordReset.action"),
      tone: "danger",
    });
    if (!okToGo) return;
    setBusyId(a.id);
    start(async () => {
      try {
        const r = await resetEmployeePassword(a.id);
        if (!r.ok) {
          toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found"));
          return;
        }
        setCopied(false);
        setResult({ account: a, password: r.password });
        setSearch("");
      } catch {
        toast.error(t("common.error"));
      } finally {
        setBusyId(null);
      }
    });
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Clipboard API faqat HTTPS'da işlaydi: aks holda parolni qölda belgilab olişadi.
      toast.error(t("owner.passwordReset.copyFailed"));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {result && (
        <div className="flex flex-col gap-3 rounded-[var(--radius-control)] border border-[color-mix(in_oklab,var(--success)_40%,transparent)] bg-[color-mix(in_oklab,var(--success)_7%,var(--surface))] p-4">
          <div className="flex min-w-0 items-center gap-3">
            <UserAvatar name={result.account.fullName} avatarUrl={result.account.avatarUrl} size="sm" clickable={false} />
            <div className="min-w-0">
              <p className="truncate text-[0.9375rem] font-semibold text-[var(--ink)]">{result.account.fullName}</p>
              <p className="truncate t-small text-[var(--ink-3)]">{result.account.email}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code
              className="select-all rounded-[var(--radius-s)] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono text-[1.0625rem] tracking-wide text-[var(--ink)]"
              aria-label={t("owner.passwordReset.newPassword")}
            >
              {result.password}
            </code>
            <Button type="button" variant="outline" onClick={() => copy(result.password)}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? t("owner.passwordReset.copied") : t("owner.passwordReset.copy")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setResult(null)}>
              {t("owner.passwordReset.done")}
            </Button>
          </div>
          <p className="t-small text-[var(--ink-2)]">{t("owner.passwordReset.resultHint")}</p>
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--ink-3)]" aria-hidden />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("owner.passwordReset.searchPlaceholder")}
          aria-label={t("owner.passwordReset.searchPlaceholder")}
          className="h-11 w-full rounded-[var(--radius-m)] border border-[var(--line-strong)] bg-[var(--surface-2)] pl-10 pr-3 t-body text-[var(--ink)] placeholder:text-[var(--ink-3)] focus-visible:border-[var(--tint)] focus-visible:outline-none"
        />
      </div>

      {search.trim().length >= 2 &&
        (matches.length === 0 ? (
          <p className="t-small text-[var(--ink-3)]">{t("owner.passwordReset.noMatches")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-[var(--line)]">
            {matches.map((a) => (
              <li key={a.id} className="flex min-w-0 flex-wrap items-center gap-3 py-2.5 sm:flex-nowrap">
                <UserAvatar name={a.fullName} avatarUrl={a.avatarUrl} size="sm" clickable={false} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.9375rem] font-medium text-[var(--ink)]">{a.fullName}</p>
                  <p className="truncate t-small text-[var(--ink-3)]">
                    {a.email}, {a.positionLabel}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busyId !== null}
                  onClick={() => reset(a)}
                  className="max-sm:ml-[52px]"
                >
                  <Key className="size-4" />
                  {t("owner.passwordReset.action")}
                </Button>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
