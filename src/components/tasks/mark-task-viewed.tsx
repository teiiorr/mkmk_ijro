"use client";
import { useEffect } from "react";
import { markTaskViewed } from "@/server/actions/task-views";

/** Heç narsa çizmaydi: ijroçi topşiriqni oçganini belgilaydi, xato jimgina e'tiborsiz. */
export function MarkTaskViewed({ taskId }: { taskId: string }) {
  useEffect(() => {
    markTaskViewed(taskId).catch(() => {});
  }, [taskId]);
  return null;
}
