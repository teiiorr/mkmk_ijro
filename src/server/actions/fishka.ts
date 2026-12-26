"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/session";
import { isOwner } from "@/lib/permissions/owner";
import { logActivity } from "@/lib/audit";
import { err, ok, type ActionResult } from "@/lib/action-result";
import { nextFishkaNumber, setFishkaNextNumber } from "@/lib/tasks/fishka";
import { FISHKA_SERIES, type FishkaSeries } from "@/lib/tasks/fishka-format";

/**
 * Keyingi xat oladigan fishka raqamini belgilaydi (faqat tizim egasi): masalan xato
 * qöyilgan fishkalardan keyin navbatni tiklaş uçun. Band raqam bölsa, keyingi böşi olinadi.
 */
export async function updateFishkaNextNumber(series: FishkaSeries, value: number): Promise<ActionResult<{ next: number }>> {
  const me = await requireUser();
  if (!isOwner(me.email)) return err("forbidden");
  if (!FISHKA_SERIES.includes(series)) return err("invalid");
  const parsed = z.number().int().min(1).max(999_999).safeParse(value);
  if (!parsed.success) return err("invalid");

  await setFishkaNextNumber(series, parsed.data);
  // Haqiqatda beriladigan raqam (band bölsa undan keyingi): egasiga darhol körsatiladi.
  const next = await nextFishkaNumber(series);
  await logActivity({ userId: me.id, action: "fishka.next_number_set", entityType: "system", newValue: { series, requested: parsed.data, next } });
  revalidatePath("/owner");
  return ok({ next });
}
