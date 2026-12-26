import type { GridEvent } from "@/components/calendar/month-grid";
import { CONTROL_COLOR, CONTROL_SOLID_INK, CONTROL_STATES, taskControlState, type ControlState } from "@/lib/tasks/control-state";

/** Server (getTranslations) va klient (useTranslations) tarjimaçisi uçun umumiy imzo. */
export type EventsT = (key: `tasks.state.${ControlState}`) => string;

export type TaskForEvent = {
  id: string;
  title: string;
  status: string;
  deadline: Date | string | null;
  date: string;
  seen: boolean;
};

/** Topşiriq → kalendar katakçasi: rangi holatni bildiradi. */
export function taskEvent(
  task: TaskForEvent,
  opts: { t: EventsT; subtitle: string | null; now: Date; hrefBase: string },
): GridEvent & { state: ControlState } {
  const state = taskControlState(task, opts.now);
  return {
    key: `t-${task.id}`,
    date: task.date,
    title: task.title,
    subtitle: opts.subtitle,
    href: `${opts.hrefBase}/${task.id}`,
    color: CONTROL_COLOR[state],
    solidInk: CONTROL_SOLID_INK[state] ?? null,
    hint: opts.t(`tasks.state.${state}`),
    state,
  };
}

/** Rang izohi: har holat rangi va nomi. */
export function stateLegend(t: EventsT) {
  return CONTROL_STATES.map((s) => ({ color: CONTROL_COLOR[s], label: t(`tasks.state.${s}`) }));
}
