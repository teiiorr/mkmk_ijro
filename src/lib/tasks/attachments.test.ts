import { describe, expect, it } from "vitest";
import {
  canAddTaskAttachments,
  canDeleteTaskAttachment,
  isUuid,
  parseTaskAttachmentUrl,
  taskAttachmentDir,
} from "./attachments";

const MANAGER = "11111111-1111-4111-8111-111111111111";
const UPLOADER = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const STUDIO = "44444444-4444-4444-8444-444444444444";
const TASK = "55555555-5555-4555-8555-555555555555";

describe("task attachment rules", () => {
  it("lets only managers of the task add files, never a studio", () => {
    expect(canAddTaskAttachments({ id: MANAGER, position: "mutaxassis", manager: true })).toBe(true);
    expect(canAddTaskAttachments({ id: OTHER, position: "mutaxassis", manager: false })).toBe(false);
    expect(canAddTaskAttachments({ id: STUDIO, position: "kontragent", manager: true })).toBe(false);
  });

  it("lets managers and the uploader delete, never a studio", () => {
    expect(canDeleteTaskAttachment({ id: MANAGER, position: "direktor", manager: true }, UPLOADER)).toBe(true);
    expect(canDeleteTaskAttachment({ id: UPLOADER, position: "mutaxassis", manager: false }, UPLOADER)).toBe(true);
    expect(canDeleteTaskAttachment({ id: OTHER, position: "mutaxassis", manager: false }, UPLOADER)).toBe(false);
    expect(canDeleteTaskAttachment({ id: OTHER, position: "mutaxassis", manager: false }, null)).toBe(false);
    expect(canDeleteTaskAttachment({ id: STUDIO, position: "kontragent", manager: true }, STUDIO)).toBe(false);
  });

  it("parses only well-formed stored URLs", () => {
    expect(parseTaskAttachmentUrl(`/api/files/task-attachments/${TASK}/abc.pdf`)).toEqual({ taskId: TASK, fileName: "abc.pdf" });
    expect(parseTaskAttachmentUrl(`/api/files/task-attachments/${TASK}/../x`)).toBeNull();
    expect(parseTaskAttachmentUrl(`/api/files/task-attachments/not-a-task/abc.pdf`)).toBeNull();
    expect(parseTaskAttachmentUrl(`/api/files/internal-docs/abc.pdf`)).toBeNull();
    expect(parseTaskAttachmentUrl(null)).toBeNull();
    expect(taskAttachmentDir(TASK)).toBe(`task-attachments/${TASK}`);
  });

  it("validates uuids", () => {
    expect(isUuid(TASK)).toBe(true);
    expect(isUuid("x")).toBe(false);
    expect(isUuid(null)).toBe(false);
  });
});
