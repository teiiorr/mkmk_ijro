import "server-only";
import { hasGrant } from "./grants";
import { parseEmailList } from "./owner";

/**
 * Topşiriq nazoratçisi: istalgan topşiriqni yopa oladi va ijroçi nomidan javob yozib,
 * topşiriqni bajarilgan deb yakunlay oladi; "Ijro nazorati"da barça topşiriqlarni köradi.
 * Javoblarni tasdiqlaş/rad etiş va topşiriqni tahrirlaş bu huquqqa kirmaydi.
 *
 * `.env` dagi `TASK_SUPERVISOR_EMAILS` (vergul bilan ajratilgan TÖLIQ email'lar) yoki egasi
 * panelidagi "tasks.supervise" huquqi orqali beriladi.
 */
const TASK_SUPERVISOR_EMAILS = new Set(parseEmailList(process.env.TASK_SUPERVISOR_EMAILS));

export function isTaskSupervisorEmail(email: string | null | undefined): boolean {
  return !!email && TASK_SUPERVISOR_EMAILS.has(email.trim().toLowerCase());
}

export async function isTaskSupervisor(user: { id: string; email: string }): Promise<boolean> {
  return isTaskSupervisorEmail(user.email) || (await hasGrant(user.id, "tasks.supervise"));
}
