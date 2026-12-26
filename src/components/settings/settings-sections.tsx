"use client";
import { useState, useTransition } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { LanguageChips } from "@/components/language-switcher";
import { TonePicker } from "@/components/tone-picker";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Choice } from "@/components/ui-biib/Choice";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { Rows } from "@/components/ui-biib/Rows";
import { Section } from "@/components/ui-biib/Section";
import { Status } from "@/components/ui-biib/Status";
import { SwitchRow } from "@/components/ui/switch-row";
import type { ActionResult } from "@/lib/action-result";
import { useTheme, type Theme } from "@/lib/use-theme";
import { changePasswordSelf, confirm2fa, disable2fa, setNotificationFlags, start2faSetup } from "@/server/actions/settings";

const THEMES: readonly Theme[] = ["light", "dark", "system"];

/** Til, mavzu va fon rangi: hammasi bosilişi bilan almaşadi. */
export function LookSection() {
  const t = useTranslations();
  const { theme, setTheme } = useTheme();
  return (
    <Section title={t("settings.tabs.personal")}>
      <Card className="flex flex-col gap-5">
        <div>
          <p className="mb-2 font-medium text-[var(--ink)]">{t("settings.personal.language")}</p>
          <LanguageChips />
        </div>
        <div>
          <p className="mb-2 font-medium text-[var(--ink)]">{t("settings.personal.theme")}</p>
          <Choice
            label={t("settings.personal.theme")}
            items={THEMES.map((value) => ({ value, label: t(`settings.theme.${value}`) }))}
            value={theme}
            onChange={setTheme}
            className="grid-cols-3"
          />
        </div>
        <div>
          <p id="settings-tone" className="mb-1 font-medium text-[var(--ink)]">{t("theme.background")}</p>
          <TonePicker labelledBy="settings-tone" />
        </div>
      </Card>
    </Section>
  );
}

export function NotificationsSection({ inApp, email }: { inApp: boolean; email: boolean }) {
  const t = useTranslations();
  const [flags, setFlags] = useState({ inAppEnabled: inApp, emailEnabled: email });
  const [, start] = useTransition();

  function set(key: keyof typeof flags, value: boolean) {
    setFlags((f) => ({ ...f, [key]: value }));
    start(async () => {
      try {
        await setNotificationFlags({ [key]: value });
      } catch {
        setFlags((f) => ({ ...f, [key]: !value }));
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <Section title={t("settings.tabs.notifications")}>
      <Card>
        <Rows>
          <SwitchRow label={t("settings.notifs.inApp")} checked={flags.inAppEnabled} onChange={(v) => set("inAppEnabled", v)} />
          <SwitchRow label={t("settings.notifs.email")} checked={flags.emailEnabled} onChange={(v) => set("emailEnabled", v)} />
        </Rows>
      </Card>
    </Section>
  );
}

/** Parol va ikki bosqiçli kiriş. */
export function SecuritySections({ twoFactorEnabled }: { twoFactorEnabled: boolean }) {
  const t = useTranslations();
  const [pending, start] = useTransition();
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);

  function run(action: () => Promise<ActionResult>, done: string, after?: () => void) {
    start(async () => {
      try {
        const r = await action();
        if (!r.ok) {
          toast.error(t(`settings.security.errors.${r.error}` as "settings.security.errors.invalid_code"));
          return;
        }
        toast.success(done);
        after?.();
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    run(
      () => changePasswordSelf(String(fd.get("current") ?? ""), String(fd.get("next") ?? "")),
      t("settings.security.messages.passwordChanged"),
      () => form.reset(),
    );
  }

  function sendCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("token") ?? "").trim();
    if (twoFactorEnabled) run(() => disable2fa(code), t("settings.security.messages.twoFaDisabled"));
    else run(() => confirm2fa(code), t("settings.security.messages.twoFaEnabled"), () => setSetup(null));
  }

  const begin = () =>
    start(async () => {
      try {
        setSetup(await start2faSetup());
      } catch {
        toast.error(t("common.error"));
      }
    });

  return (
    <>
      <Section title={t("settings.security.changePassword")}>
        <Card>
          <form onSubmit={changePassword} className="flex flex-col gap-4">
            <Field id="pw-current" label={t("settings.security.current")} required>
              {(c) => <Input {...c} name="current" type="password" autoComplete="current-password" />}
            </Field>
            <Field id="pw-next" label={t("settings.security.newPass")} required>
              {(c) => <Input {...c} name="next" type="password" autoComplete="new-password" minLength={8} />}
            </Field>
            <div className="flex justify-end">
              <Button type="submit" loading={pending}>{t("settings.security.change")}</Button>
            </div>
          </form>
        </Card>
      </Section>

      <Section title={t("settings.security.twoFa")} action={twoFactorEnabled && <Status tone="success">{t("settings.security.twoFaOn")}</Status>}>
        <Card className="flex flex-col gap-4">
          <p className="text-[var(--ink-2)]">{t("settings.security.twoFaHint")}</p>
          {!twoFactorEnabled && !setup ? (
            <div className="flex justify-end">
              <Button variant="glass" onClick={begin} loading={pending}>{t("settings.security.startSetup")}</Button>
            </div>
          ) : (
            <form onSubmit={sendCode} className="flex flex-col gap-4">
              {setup && (
                <>
                  <Image src={setup.qr} alt="QR" width={200} height={200} unoptimized className="mx-auto rounded-[var(--radius-control)]" />
                  <p className="t-small text-[var(--ink-3)]">
                    {t("settings.security.manualEntry")} <code className="select-all font-mono text-[var(--ink)] [overflow-wrap:anywhere]">{setup.secret}</code>
                  </p>
                </>
              )}
              <Field id="totp" label={t(twoFactorEnabled ? "settings.security.disablePlaceholder" : "settings.security.codePlaceholder")} required>
                {(c) => <Input {...c} name="token" inputMode="numeric" autoComplete="one-time-code" maxLength={6} />}
              </Field>
              <div className="flex justify-end gap-2">
                {setup && <Button variant="ghost" onClick={() => setSetup(null)} disabled={pending}>{t("common.cancel")}</Button>}
                <Button type="submit" variant={twoFactorEnabled ? "glass" : "primary"} loading={pending}>
                  {t(twoFactorEnabled ? "settings.security.disable" : "settings.security.verify")}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </Section>
    </>
  );
}
