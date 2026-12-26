import {
  IconBallpen,
  IconBrush,
  IconClipboardList,
  IconHanger,
  IconKeyframes,
  IconMasksTheater,
  IconMicrophone,
  IconMusic,
  IconPalette,
  IconScissors,
  IconSpeakerphone,
  IconUser,
  IconBriefcase,
  IconVideo,
  IconWand,
  IconWriting,
} from "@tabler/icons-react";
import type { TablerIcon } from "@/components/ui-biib/Button";
import { toTeamRole, type TeamRole } from "@/lib/projects/team-roles";
import { cn } from "@/lib/utils";

const ICONS: Record<TeamRole, TablerIcon> = {
  director: IconSpeakerphone,
  screenwriter: IconWriting,
  author: IconBallpen,
  producer: IconBriefcase,
  operator: IconVideo,
  editor: IconScissors,
  artist: IconPalette,
  composer: IconMusic,
  sound: IconMicrophone,
  costume: IconHanger,
  makeup: IconBrush,
  vfx: IconWand,
  animator: IconKeyframes,
  actor: IconMasksTheater,
  assistant: IconClipboardList,
  other: IconUser,
};

/** Vazifa belgisi: karnay (rejissyor), qayçi (montajçi), kamera (operator) va hokazo. */
export function TeamRoleIcon({ role, className }: { role: string; className?: string }) {
  const Icon = ICONS[toTeamRole(role)];
  return (
    <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-[var(--surface-2)] text-[var(--accent-text)]", className)}>
      <Icon size={22} stroke={1.75} />
    </span>
  );
}
