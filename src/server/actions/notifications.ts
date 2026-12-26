"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { markAllAsRead, markOneAsRead, markReadByPath } from "@/lib/notifications";
import { ok, err, type ActionResult } from "@/lib/action-result";

// Form action sifatida ham işlatiladi (bildirişnomalar sahifasi), şuning uçun void qaytaradi.
export async function markAllRead(): Promise<void> {
  const me = await requireUser();
  const changed = await markAllAsRead(me.id);
  if (changed > 0) revalidatePath("/notifications");
}

export async function markNotificationRead(id: string): Promise<ActionResult> {
  const me = await requireUser();
  if (!z.string().uuid().safeParse(id).success) return err("invalid");
  const changed = await markOneAsRead(me.id, id);
  if (changed > 0) revalidatePath("/notifications");
  return ok();
}

// Ilova içidagi nisbiy yöl (/tasks/...), lokal prefiksisiz: bildirişnoma havolalari şunday saqlanadi.
const pathSchema = z.string().max(500).regex(/^\/(?!\/)[^?#\s]*$/);

export async function markNotificationsReadByPath(path: string): Promise<ActionResult<{ count: number }>> {
  const me = await requireUser();
  if (!pathSchema.safeParse(path).success) return err("invalid");
  const count = await markReadByPath(me.id, path);
  return ok({ count });
}
