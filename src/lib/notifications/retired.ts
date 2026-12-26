import { notInArray } from "drizzle-orm";
import { notifications } from "@/lib/db/schema";

/**
 * Muddat eslatmalari (ertaga / bugun / muddat ötdi, keçikiş haqida xabar, ertalabki xulosa)
 * öçirilgan: avval kelganlari ham ro'yxatda va hisoblagiçda körinmaydi. Yozuvlar bazada
 * qoladi, faqat körsatilmaydi.
 */
export const RETIRED_NOTIFICATION_TYPES = [
  "task.due_soon",
  "task.overdue",
  "task.overdue_escalation",
  "task.digest",
  "task.deadline_24h",
];

export const visibleNotifications = () => notInArray(notifications.type, RETIRED_NOTIFICATION_TYPES);
