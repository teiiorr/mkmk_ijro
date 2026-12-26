"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPlus, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { Rows } from "@/components/ui-biib/Rows";
import { Section } from "@/components/ui-biib/Section";
import { Textarea } from "@/components/ui-biib/Textarea";
import { SwitchRow } from "@/components/ui/switch-row";
import { saveContactCard } from "@/server/actions/contact-card";
import {
  MAX_SKILLS,
  MAX_SKILL_LEN,
  PHONE_RE,
  TELEGRAM_RE,
  normalizeSkill,
  normalizeSkills,
  normalizeTelegram,
} from "./logic";

export type MyContactCardInit = {
  workPhone?: string | null;
  internalExt?: string | null;
  room?: string | null;
  telegramUsername?: string | null;
  bio?: string | null;
  skills?: string[] | null;
  showMobile?: boolean | null;
  /** users.phone: mobil raqam. */
  phone?: string | null;
};

type FieldErrors = { telegram?: string; workPhone?: string; mobile?: string };

/** Xodimning öz kontakt kartasi: telefon, xona, Telegram, könikmalar. */
export function MyContactCardForm({ init }: { init: MyContactCardInit }) {
  const t = useTranslations("staffX.staffDirectory");
  const tc = useTranslations("common");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [telegram, setTelegram] = useState(init.telegramUsername ?? "");
  const [showMobile, setShowMobile] = useState(!!init.showMobile);
  const [skills, setSkills] = useState<string[]>(init.skills ?? []);
  const [draft, setDraft] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  function addSkill() {
    const v = normalizeSkill(draft).slice(0, MAX_SKILL_LEN);
    if (v && !skills.includes(v) && skills.length < MAX_SKILLS) setSkills([...skills, v]);
    setDraft("");
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const text = (key: string) => String(fd.get(key) ?? "").trim();
    const tg = normalizeTelegram(telegram);
    const workPhone = text("workPhone");
    const mobile = text("mobile");
    const next: FieldErrors = {
      telegram: tg && !TELEGRAM_RE.test(tg) ? t("invalidTelegram") : undefined,
      workPhone: PHONE_RE.test(workPhone) ? undefined : t("invalidPhone"),
      mobile: PHONE_RE.test(mobile) ? undefined : t("invalidPhone"),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    // «+» bosilmay qolgan könikma ham saqlanadi.
    const finalSkills = normalizeSkills(draft.trim() ? [...skills, draft] : skills).map((s) => s.slice(0, MAX_SKILL_LEN)).slice(0, MAX_SKILLS);
    start(async () => {
      try {
        const res = await saveContactCard({
          workPhone,
          internalExt: text("internalExt"),
          room: text("room"),
          telegramUsername: tg,
          bio: text("bio"),
          skills: finalSkills,
          showMobile,
          mobile,
        });
        if (!res.ok) {
          toast.error(res.error === "invalid_telegram" ? t("invalidTelegram") : res.error === "invalid_phone" ? t("invalidPhone") : tc("error"));
          return;
        }
        setTelegram(tg);
        setSkills(finalSkills);
        setDraft("");
        toast.success(t("saved"));
        router.refresh();
      } catch {
        toast.error(tc("error"));
      }
    });
  }

  return (
    <Section title={t("myCardTitle")}>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          <p className="text-[var(--ink-2)]">{t("myCardHint")}</p>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field id="card-mobile" label={t("mobile")} error={errors.mobile}>
              {(c) => <Input {...c} name="mobile" type="tel" inputMode="tel" autoComplete="tel" maxLength={50} defaultValue={init.phone ?? ""} placeholder="+998 90 000 00 00" />}
            </Field>
            <Field id="card-work" label={t("workPhone")} error={errors.workPhone}>
              {(c) => <Input {...c} name="workPhone" type="tel" inputMode="tel" autoComplete="off" maxLength={50} defaultValue={init.workPhone ?? ""} placeholder="+998 71 000 00 00" />}
            </Field>
            <Field id="card-telegram" label={t("telegram")} error={errors.telegram}>
              {(c) => (
                <span className="relative block">
                  <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ink-3)]">@</span>
                  <Input
                    {...c}
                    value={telegram}
                    onChange={(e) => setTelegram(e.target.value)}
                    onBlur={() => setTelegram((v) => normalizeTelegram(v))}
                    maxLength={64}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="pl-9"
                  />
                </span>
              )}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id="card-ext" label={t("internalExt")} className="min-w-0">
                {(c) => <Input {...c} name="internalExt" inputMode="numeric" maxLength={10} defaultValue={init.internalExt ?? ""} />}
              </Field>
              <Field id="card-room" label={t("room")} className="min-w-0">
                {(c) => <Input {...c} name="room" maxLength={50} defaultValue={init.room ?? ""} />}
              </Field>
            </div>
          </div>
          <Field id="card-bio" label={t("bio")}>
            {(c) => <Textarea {...c} name="bio" maxLength={500} rows={3} defaultValue={init.bio ?? ""} />}
          </Field>
          <Field id="card-skill" label={t("skills")} hint={skills.length >= MAX_SKILLS ? t("skillsLimit", { max: MAX_SKILLS }) : undefined}>
            {(c) => (
              <>
                <span className="flex gap-2">
                  <Input
                    {...c}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || (e.key !== "Enter" && e.key !== ",")) return;
                      e.preventDefault();
                      addSkill();
                    }}
                    maxLength={MAX_SKILL_LEN}
                    placeholder={t("addSkill")}
                    disabled={skills.length >= MAX_SKILLS}
                    enterKeyHint="done"
                    className="min-w-0"
                  />
                  <Button variant="glass" icon={IconPlus} iconOnly aria-label={tc("add")} onClick={addSkill} disabled={!draft.trim()} />
                </span>
                {skills.length > 0 && (
                  <span className="flex flex-wrap gap-2">
                    {skills.map((s) => (
                      <button key={s} type="button" onClick={() => setSkills(skills.filter((x) => x !== s))} aria-label={t("removeSkill", { skill: s })} className="chip max-w-full">
                        <span className="min-w-0 truncate">{s}</span>
                        <IconX className="size-[18px] shrink-0 text-[var(--ink-3)]" aria-hidden />
                      </button>
                    ))}
                  </span>
                )}
              </>
            )}
          </Field>
          <Rows className="my-0 border-y border-[var(--line)]">
            <SwitchRow label={t("showMobile")} hint={t("showMobileHint")} checked={showMobile} onChange={setShowMobile} />
          </Rows>
          <div className="flex justify-end">
            <Button type="submit" loading={pending}>{tc("save")}</Button>
          </div>
        </form>
      </Card>
    </Section>
  );
}
