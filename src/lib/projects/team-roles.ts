/**
 * Ijodiy jamoadagi vazifalar, körsatiladigan tartibda. Nomlari: `projects.team.role.<kod>`,
 * belgilari: components/projects/team-role-icon.tsx.
 */
export const TEAM_ROLES = [
  "director",
  "screenwriter",
  "author",
  "producer",
  "operator",
  "editor",
  "artist",
  "composer",
  "sound",
  "costume",
  "makeup",
  "vfx",
  "animator",
  "actor",
  "assistant",
  "other",
] as const;

export type TeamRole = (typeof TEAM_ROLES)[number];

/** Deyarli har bir filmda bor vazifalar: boʻsh boʻlsa, muharrirga "qoʻshish" katagi körinadi. */
export const CORE_TEAM_ROLES: readonly TeamRole[] = ["director", "screenwriter", "operator", "editor", "artist", "composer"];

export function isTeamRole(value: string | null | undefined): value is TeamRole {
  return !!value && (TEAM_ROLES as readonly string[]).includes(value);
}

/** Notaniş kod "boşqa" deb öqiladi: sahifa buzilmaydi. */
export function toTeamRole(value: string | null | undefined): TeamRole {
  return isTeamRole(value) ? value : "other";
}

/** Rejissyor doim birinçi, keyin vazifalar tartibida; bir xil vazifada qöşilgan tartib saqlanadi. */
export function sortTeam<T extends { role: string }>(members: readonly T[]): T[] {
  const rank = (role: string) => TEAM_ROLES.indexOf(toTeamRole(role));
  return [...members].sort((a, b) => rank(a.role) - rank(b.role));
}
