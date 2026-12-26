"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconCheck, IconCopy } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { FormMessage } from "@/components/ui-biib/FormMessage";
import { Input } from "@/components/ui-biib/Input";
import { NativeSelect } from "@/components/ui-biib/NativeSelect";
import { localizeName } from "@/lib/names";
import { STAFF_POSITIONS } from "@/lib/permissions/positions";
import { inviteEmployee } from "@/server/actions/employees";

/** Yangi xodimni taklif qiliş. Poçta ulanmagan bölsa, havola şu yerda körsatiladi va uni rahbar özi yuboradi. */
export function InviteEmployeeForm({ departments, managers }: { departments: { id: string; name: string }[]; managers: { id: string; fullName: string }[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("locale", locale);
    start(async () => {
      try {
        const r = await inviteEmployee(fd);
        if (!r.ok) { setError(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        if (!r.mailed) { setLink(r.link); return; }
        toast.success(t("employees.invited"));
        router.push("/employees");
      } catch {
        setError(t("common.error"));
      }
    });
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      toast.error(t("common.copy.failed"));
    }
  }

  if (link) {
    return (
      <div className="rise-in flex flex-col gap-4">
        <p className="text-[var(--ink-2)]">{t("employees.inviteLink.hint")}</p>
        <code className="select-all break-all rounded-[var(--radius-control)] bg-[var(--surface-2)] px-4 py-4 font-mono text-[var(--ink)]">{link}</code>
        <div className="flex flex-wrap-reverse justify-end gap-2">
          <Button variant="ghost" onClick={() => router.push("/employees")}>{t("common.close")}</Button>
          <Button icon={copied ? IconCheck : IconCopy} onClick={() => void copy(link)}>{copied ? t("common.copy.success") : t("employees.inviteLink.copy")}</Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      <Field id="fullName" label={t("common.fullName")} required>
        {(c) => <Input {...c} name="fullName" minLength={2} autoComplete="off" />}
      </Field>
      <Field id="email" label={t("common.email")} required>
        {(c) => <Input {...c} name="email" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" />}
      </Field>
      <Field id="position" label={t("common.position")} required>
        {(c) => (
          <NativeSelect {...c} name="position" defaultValue="mutaxassis">
            {STAFF_POSITIONS.filter((p) => p !== "direktor").map((p) => <option key={p} value={p}>{t(`positions.${p}`)}</option>)}
          </NativeSelect>
        )}
      </Field>
      <Field id="departmentId" label={t("common.department")}>
        {(c) => (
          <NativeSelect {...c} name="departmentId" defaultValue="">
            <option value="">{t("common.selectPlaceholder")}</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </NativeSelect>
        )}
      </Field>
      <Field id="reportsToUserId" label={t("employees.reportsTo")}>
        {(c) => (
          <NativeSelect {...c} name="reportsToUserId" defaultValue="">
            <option value="">{t("common.selectPlaceholder")}</option>
            {managers.map((m) => <option key={m.id} value={m.id}>{localizeName(m.fullName, locale)}</option>)}
          </NativeSelect>
        )}
      </Field>
      <div className="flex flex-col gap-3 sm:col-span-2">
        <FormMessage tone="error">{error}</FormMessage>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => router.push("/employees")} disabled={pending}>{t("common.cancel")}</Button>
          <Button type="submit" loading={pending}>{t("employees.sendInvite")}</Button>
        </div>
      </div>
    </form>
  );
}
