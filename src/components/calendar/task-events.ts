import type { GridEvent } from "@/components/calendar/month-grid";
import { CONTROL_COLOR, CONTROL_SOLID_INK, CONTROL_STATES, taskControlState, type ControlState } from "@/lib/tasks/control-state";
import { fishkaLabel } from "@/lib/tasks/fishka-format";

type StateKey = `tasks.state.${ControlState}`;
type FishkaKey = "tasks.fishka.tagNumber" | "tasks.fishka.tagNumberXdfu";
/** Server (getTranslations) va klient (useTranslations) tarjimaçisi uçun umumiy imzo. */
export type EventsT = ((key: StateKey) => string) & ((key: FishkaKey, values: { number: number }) => string);

export type TaskForEvent = {
  id: string;
  title: string;
  status: string;
  deadline: Date | string | null;
  date: string;
  seen: boolean;
  fishka?: readonly { s: string; n: number }[] | null;
};

/** Topşiriq → kalendar katakçasi: holat rangi, fishka bölsa raqami sarlavha oldida. */
export function taskEvent(
  task: TaskForEvent,
  opts: { t: EventsT; subtitle: string | null; now: Date; hrefBase?: string },
): GridEvent & { state: ControlState } {
  const state = taskControlState(task, opts.now);
  const fishka = task.fishka?.length ? task.fishka.map((f) => fishkaLabel(opts.t, f.s, f.n)).join(", ") : null;
  return {
    key: `t-${task.id}`,
    date: task.date,
    title: task.title,
    prefix: fishka,
    subtitle: opts.subtitle,
    href: `${opts.hrefBase ?? "/tasks"}/${task.id}`,
    color: CONTROL_COLOR[state],
    solidInk: CONTROL_SOLID_INK[state] ?? null,
    hint: opts.t(`tasks.state.${state}`),
    state,
  };
}

/** Rang izohi; `events` berilsa, har holatning soni ham (faqat körsatilgan oy). */
export function stateLegend(t: EventsT, events?: { state: ControlState; date: string }[], month?: string) {
  return CONTROL_STATES.map((s) => ({
    color: CONTROL_COLOR[s],
    label: t(`tasks.state.${s}`),
    count: events ? events.filter((e) => e.state === s && (!month || e.date.startsWith(month))).length : undefined,
  }));
}
