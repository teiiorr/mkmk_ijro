import { describe, expect, it } from "vitest";
import {
  blankToNull,
  buildTaskDiff,
  fmtDdMm,
  isIsoDate,
  isTaskManager,
  isoToDeadline,
  toTashkentIso,
  touchesLockedFields,
  type EditableTaskFields,
} from "./task-edit";

describe("dates (Tashkent, UTC+5)", () => {
  it("maps late-evening UTC instants to the next Tashkent day", () => {
    expect(toTashkentIso(new Date("2026-10-09T18:59:00Z"))).toBe("2026-10-09");
    expect(toTashkentIso(new Date("2026-10-09T19:00:00Z"))).toBe("2026-10-10");
  });
  it("stores a deadline as the end of that day in Tashkent", () => {
    const d = isoToDeadline("2026-10-17");
    expect(d.toISOString()).toBe("2026-10-17T18:59:59.000Z");
    expect(toTashkentIso(d)).toBe("2026-10-17");
  });
  it("validates ISO dates strictly", () => {
    expect(isIsoDate("2026-10-17")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("17.10.2026")).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });
  it("formats dd.mm", () => {
    expect(fmtDdMm("2026-10-07")).toBe("07.10");
    expect(fmtDdMm(null)).toBe("-");
  });
});

describe("isTaskManager", () => {
  const task = { createdByUserId: "creator" };
  it("is true for the creator, direktor and orinbosar only", () => {
    expect(isTaskManager({ id: "creator", position: "mutaxassis" }, task)).toBe(true);
    expect(isTaskManager({ id: "x", position: "direktor" }, task)).toBe(true);
    expect(isTaskManager({ id: "x", position: "orinbosar" }, task)).toBe(true);
    expect(isTaskManager({ id: "x", position: "bolim_boshligi" }, task)).toBe(false);
    expect(isTaskManager({ id: "x", position: "kontragent" }, task)).toBe(false);
  });
});

describe("buildTaskDiff", () => {
  const base: EditableTaskFields = {
    title: "Hisobot",
    description: "Matn",
    priority: "medium",
    deadlineDate: "2026-10-10",
    documentNumber: null,
  };

  it("returns an empty diff when nothing changed (whitespace ignored)", () => {
    const d = buildTaskDiff(base, { ...base, title: "  Hisobot ", description: "Matn  ", documentNumber: "  " });
    expect(d.changed).toEqual([]);
  });
  it("records old and new values of a deadline change", () => {
    const d = buildTaskDiff(base, { ...base, deadlineDate: "2026-10-17" });
    expect(d.changed).toEqual(["deadlineDate"]);
    expect(d.old).toEqual({ deadlineDate: "2026-10-10" });
    expect(d.next).toEqual({ deadlineDate: "2026-10-17" });
    expect(touchesLockedFields(d)).toBe(true);
  });
  it("treats an emptied description as NULL and keeps it editable after completion", () => {
    const d = buildTaskDiff(base, { ...base, description: "   ", documentNumber: "7" });
    expect(d.changed).toEqual(["description", "documentNumber"]);
    expect(d.next.description).toBeNull();
    expect(touchesLockedFields(d)).toBe(false);
  });
  it("normalizes blank text", () => {
    expect(blankToNull(null)).toBeNull();
    expect(blankToNull("  ")).toBeNull();
    expect(blankToNull(" a ")).toBe("a");
  });
});
