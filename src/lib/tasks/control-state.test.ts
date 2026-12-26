import { describe, expect, it } from "vitest";
import { taskControlState } from "./control-state";

const NOW = new Date("2026-11-18T12:00:00Z");
const YESTERDAY = "2026-11-17T18:59:59Z";
const TONIGHT = "2026-11-18T18:59:59Z";

describe("taskControlState", () => {
  it("separates unseen and seen open tasks", () => {
    expect(taskControlState({ status: "todo", deadline: TONIGHT, seen: false }, NOW)).toBe("unseen");
    expect(taskControlState({ status: "in_progress", deadline: null, seen: true }, NOW)).toBe("seen");
  });

  it("marks an open task red once the deadline day is over", () => {
    expect(taskControlState({ status: "todo", deadline: YESTERDAY, seen: false }, NOW)).toBe("overdue");
    expect(taskControlState({ status: "rejected", deadline: YESTERDAY, seen: true }, NOW)).toBe("overdue");
    // Muddat kuni hali tugamagan: kun oxirigaça qizil emas.
    expect(taskControlState({ status: "in_progress", deadline: TONIGHT, seen: true }, NOW)).toBe("seen");
  });

  it("never paints answered or completed tasks red", () => {
    expect(taskControlState({ status: "under_review", deadline: YESTERDAY, seen: true }, NOW)).toBe("answered");
    expect(taskControlState({ status: "completed", deadline: YESTERDAY, seen: true }, NOW)).toBe("done");
  });
});
