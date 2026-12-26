"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { IconPencil, IconPhone, IconPlus, IconTrash } from "@tabler/icons-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui-biib/Button";
import { Card } from "@/components/ui-biib/Card";
import { Field } from "@/components/ui-biib/Field";
import { Input } from "@/components/ui-biib/Input";
import { Line } from "@/components/ui-biib/Line";
import { Section } from "@/components/ui-biib/Section";
import { CORE_TEAM_ROLES, TEAM_ROLES, toTeamRole, type TeamRole } from "@/lib/projects/team-roles";
import { phoneLinks } from "@/lib/phones";
import { removeTeamMember, saveTeamMember } from "@/server/actions/project-team";
import { cn } from "@/lib/utils";
import { TeamRoleIcon } from "./team-role-icon";

export type TeamMember = { id: string; role: string; fullName: string; phone: string | null };
type Draft = { id?: string; role: TeamRole | null; fullName: string; phone: string };

const ROW = "flex min-h-[4.25rem] min-w-0 items-center gap-3 py-2.5";

/**
 * Ijodiy jamoa. Muharrir boʻsh vazifani bosadi, ismni yozadi, saqlaydi: boşqa qadam yöq.
 * Qolganlar faqat kiritilgan odamlarni köradi.
 */
export function TeamSection({ projectId, members, canEdit }: { projectId: string; members: TeamMember[]; canEdit: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const confirm = useConfirm();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, start] = useTransition();

  const roleName = (role: string) => t(`projects.team.role.${toTeamRole(role)}` as "projects.team.role.director");
  const filled = new Set(members.map((m) => m.role));
  const missing = canEdit ? CORE_TEAM_ROLES.filter((role) => !filled.has(role)) : [];

  function finish(result: { ok: boolean; error?: string }, message: string) {
    if (!result.ok) {
      toast.error(t(`common.actionErrors.${result.error}` as "common.actionErrors.not_found"));
      return;
    }
    toast.success(message);
    setDraft(null);
    router.refresh();
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft?.role) return;
    const { id, role, fullName, phone } = draft;
    start(async () => {
      try {
        finish(await saveTeamMember({ projectId, id, role, fullName, phone: phone || null }), t("projects.team.saved"));
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  async function remove() {
    const id = draft?.id;
    if (!id) return;
    const yes = await confirm({ title: t("projects.team.removeConfirm", { name: draft.fullName }), confirmLabel: t("projects.contractor.remove"), tone: "danger" });
    if (!yes) return;
    start(async () => {
      try {
        finish(await removeTeamMember(projectId, id), t("projects.team.removed"));
      } catch {
        toast.error(t("common.error"));
      }
    });
  }

  return (
    <Section
      title={t("projects.team.title")}
      action={
        canEdit && (
          <Button variant="glass" size="40" icon={IconPlus} onClick={() => setDraft({ role: null, fullName: "", phone: "" })}>
            {t("projects.team.add")}
          </Button>
        )
      }
    >
      {members.length === 0 && missing.length === 0 ? (
        <Card className="text-[var(--ink-2)]">{t("projects.team.empty")}</Card>
      ) : (
        <Card bare className="overflow-hidden px-4 sm:px-5">
          <ul className="split-list">
            {members.map((m) => (
              <li key={m.id} className={ROW}>
                <TeamRoleIcon role={m.role} />
                <span className="min-w-0 flex-1">
                  <Line className="t-small text-[var(--ink-3)]">{roleName(m.role)}</Line>
                  <Line className="font-medium text-[var(--ink)]">{m.fullName}</Line>
                </span>
                {phoneLinks(m.phone).slice(0, 1).map((phone) => (
                  <Button key={phone.href} asChild variant="ghost" icon={IconPhone} className="nav-arrow text-[var(--success)]">
                    <a href={phone.href} aria-label={t("common.callTo", { phone: phone.label })} />
                  </Button>
                ))}
                {canEdit && (
                  <Button
                    iconOnly
                    variant="ghost"
                    icon={IconPencil}
                    className="-mr-3"
                    aria-label={`${t("common.edit")}: ${m.fullName}`}
                    onClick={() => setDraft({ id: m.id, role: toTeamRole(m.role), fullName: m.fullName, phone: m.phone ?? "" })}
                  />
                )}
              </li>
            ))}
            {missing.map((role) => (
              <li key={role} className="flex">
                <button type="button" onClick={() => setDraft({ role, fullName: "", phone: "" })} aria-label={`${t("projects.team.add")}: ${roleName(role)}`} className={cn(ROW, "w-full text-left")}>
                  <TeamRoleIcon role={role} />
                  <Line className="flex-1 text-[var(--ink-2)]">{roleName(role)}</Line>
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center text-[var(--link)]">
                    <IconPlus className="size-5" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{t(draft?.id ? "projects.team.editTitle" : draft?.role ? "projects.team.title" : "projects.team.pickRole")}</DialogTitle>
          </DialogHeader>
          {draft && !draft.role && (
            <ul className="stagger grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
              {TEAM_ROLES.map((role) => (
                <li key={role} className="flex">
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, role })}
                    className="pressable card-link flex min-h-16 w-full min-w-0 items-center gap-3 rounded-[var(--radius-control)] border border-[var(--line)] p-2 pr-3 text-left text-[var(--ink)]"
                  >
                    <TeamRoleIcon role={role} />
                    <Line>{roleName(role)}</Line>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {draft?.role && (
            <form onSubmit={save} className="flex flex-col gap-5">
              <button
                type="button"
                onClick={() => setDraft({ ...draft, role: null })}
                className="pressable flex items-center gap-3 rounded-[var(--radius-control)] border border-[var(--line)] p-2 pr-4 text-left"
              >
                <TeamRoleIcon role={draft.role} />
                <Line className="flex-1 font-medium text-[var(--ink)]">{roleName(draft.role)}</Line>
                <span className="font-semibold text-[var(--link)]">{t("projects.team.changeRole")}</span>
              </button>
              <Field id="team-name" label={t("projects.team.name")} required>
                {(control) => (
                  <Input {...control} value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} minLength={2} maxLength={255} autoComplete="off" autoCapitalize="words" />
                )}
              </Field>
              <Field id="team-phone" label={t("projects.team.phone")}>
                {(control) => <Input {...control} type="tel" inputMode="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} maxLength={50} autoComplete="off" />}
              </Field>
              <DialogFooter>
                {draft.id ? (
                  <Button variant="ghost" icon={IconTrash} onClick={remove} disabled={pending}>
                    {t("projects.contractor.remove")}
                  </Button>
                ) : (
                  <Button variant="ghost" onClick={() => setDraft(null)} disabled={pending}>
                    {t("common.cancel")}
                  </Button>
                )}
                <Button type="submit" loading={pending}>
                  {t("common.save")}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Section>
  );
}
