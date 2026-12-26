// Studiya topşiriği uçun sof yordamçilar: Toşkent sanalari, kim boşqaradi va tahrirda nima
// özgargani. DB va React yöq: server amallari, mijoz va testlar bir xil qoidaga tayanadi.

const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Lahzaning Toşkentdagi kalendar sanasi ('YYYY-MM-DD'). */
export function toTashkentIso(d: Date | string): string {
  return new Date(new Date(d).getTime() + TASHKENT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Haqiqiy 'YYYY-MM-DD' sanasimi. */
export function isIsoDate(s: unknown): s is string {
  if (typeof s !== "string" || !ISO_DATE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Muddat tanlangan kunning oxirigaça: Toşkent 23:59:59 (UTC 18:59:59), sana özgarmaydi. */
export function isoToDeadline(iso: string): Date {
  return new Date(`${iso}T23:59:59+05:00`);
}

/** Bildirişnomalar uçun 'dd.mm'; sana yöq bölsa çiziqça. */
export function fmtDdMm(iso: string | null | undefined): string {
  if (!iso || !ISO_DATE.test(iso)) return "-";
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
}

const MANAGER_POSITIONS: readonly string[] = ["direktor", "orinbosar"];

/** Topşiriqni bergan xodim, direktor va örinbosar uni boşqaradi (loyiha muharrirlari alohida tekşiriladi). */
export function isTaskManager(me: { id: string; position: string }, task: { createdByUserId: string }): boolean {
  return task.createdByUserId === me.id || MANAGER_POSITIONS.includes(me.position);
}

export type EditableTaskFields = {
  title: string;
  description: string | null;
  priority: string;
  /** Toşkent sanasi yoki null. */
  deadlineDate: string | null;
  documentNumber: string | null;
};

export type EditableField = keyof EditableTaskFields;

export type TaskDiff = {
  changed: EditableField[];
  old: Partial<EditableTaskFields>;
  next: Partial<EditableTaskFields>;
};

/** Faqat böş joydan iborat matn NULL bölib saqlanadi, çetdagi böşliqlar hisobga olinmaydi. */
export function blankToNull(s: string | null | undefined): string | null {
  return (s ?? "").trim() || null;
}

const EDITABLE_FIELDS: readonly EditableField[] = ["title", "description", "priority", "deadlineDate", "documentNumber"];

export function buildTaskDiff(prev: EditableTaskFields, next: EditableTaskFields): TaskDiff {
  const norm = (f: EditableTaskFields): EditableTaskFields => ({
    ...f,
    title: f.title.trim(),
    description: blankToNull(f.description),
    documentNumber: blankToNull(f.documentNumber),
  });
  const a = norm(prev);
  const b = norm(next);
  const diff: TaskDiff = { changed: [], old: {}, next: {} };
  for (const k of EDITABLE_FIELDS) {
    if (a[k] === b[k]) continue;
    diff.changed.push(k);
    (diff.old as Record<string, unknown>)[k] = a[k];
    (diff.next as Record<string, unknown>)[k] = b[k];
  }
  return diff;
}

// Yopilgan topşiriqda faqat tavsif va hujjat raqami özgaradi.
const EDITABLE_WHEN_COMPLETED: readonly EditableField[] = ["description", "documentNumber"];

export function touchesLockedFields(diff: TaskDiff): boolean {
  return diff.changed.some((k) => !EDITABLE_WHEN_COMPLETED.includes(k));
}
