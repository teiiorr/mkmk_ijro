import type { StatusTone } from "@/components/ui-biib/Status";
import type { UserStatus } from "@/lib/db/schema";

/** Xodim akkaunti holatining rangi. */
export const EMPLOYEE_STATUS_TONE: Record<UserStatus, StatusTone> = {
  active: "success",
  pending: "warning",
  archived: "neutral",
  blocked: "danger",
};
