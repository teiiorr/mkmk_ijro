"use client";
import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui-biib/Button";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { Textarea } from "@/components/ui-biib/Textarea";
import { upsertEmployeeProfile } from "@/server/actions/employees";

// maxLength: employee_profiles ustunlari va server sxemasi bilan bir xil.
const FIELDS = [
  { name: "birthDate", type: "date" },
  { name: "maritalStatus", max: 20 },
  { name: "passportSerial", max: 20 },
  { name: "passportNumber", max: 20 },
  { name: "passportIssuedDate", type: "date" },
  { name: "passportIssuedBy" },
  { name: "inn", max: 20 },
  { name: "emergencyContactName", max: 255 },
  { name: "emergencyContactPhone", type: "tel", max: 50 },
  { name: "emergencyContactRelation", max: 100 },
  { name: "address" },
  { name: "education" },
] as const satisfies readonly { name: string; type?: string; max?: number }[];

type Profile = Partial<Record<(typeof FIELDS)[number]["name"] | "notesHr", string | null>>;

/** HR profili: pasport, manzil, favqulodda aloqa va içki yozuvlar. */
export function ProfileForm({ userId, profile }: { userId: string; profile: Profile | null }) {
  const t = useTranslations();
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const text = (key: string) => String(fd.get(key) ?? "").trim() || null;
    const values: Profile = Object.fromEntries([...FIELDS.map((f) => f.name), "notesHr"].map((key) => [key, text(key)]));
    start(async () => {
      try {
        const r = await upsertEmployeeProfile({ userId, ...values });
        if (!r.ok) { toast.error(t(`common.actionErrors.${r.error}` as "common.actionErrors.not_found")); return; }
        toast.success(t("common.saved"));
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <Field key={f.name} id={`profile-${f.name}`} label={t(`employees.profile.${f.name}`)}>
            {(c) => <Input {...c} name={f.name} type={"type" in f ? f.type : "text"} maxLength={"max" in f ? f.max : undefined} defaultValue={profile?.[f.name] ?? ""} autoComplete="off" />}
          </Field>
        ))}
      </div>
      <Field id="profile-notes" label={t("employees.profile.hr_notes")} hint={t("employees.profile.notesNote")}>
        {(c) => <Textarea {...c} name="notesHr" rows={3} defaultValue={profile?.notesHr ?? ""} />}
      </Field>
      <div className="flex justify-end">
        <Button type="submit" loading={pending}>{t("common.save")}</Button>
      </div>
    </form>
  );
}
