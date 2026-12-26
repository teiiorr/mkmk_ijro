/** Saytlararo POST sörovlarni rad etadi (SameSite=Lax sessiya kukisi ustidan qöşimça himoya). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  // Bir xil manbali sörovlar Origin yubormasligi mumkin: ularni Lax kuki himoyalaydi.
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}
