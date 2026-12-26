"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { notificationSettings, users } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { generateTwoFactorSecret, buildOtpAuthQr, verifyTotp } from "@/lib/auth/twofa";
import { type ActionResult } from "@/lib/action-result";
import { routing } from "@/i18n/routing";

// Klient yuborgan obyekt töğridan-töğri `.set()` ga berilmaydi: sxemada yöq maydon taşlab yuboriladi.
const flagsSchema = z.object({ inAppEnabled: z.boolean(), emailEnabled: z.boolean() }).partial();

export async function setNotificationFlags(input: z.infer<typeof flagsSchema>) {
  const me = await requireUser();
  const flags = flagsSchema.parse(input);
  await db
    .insert(notificationSettings)
    .values({ userId: me.id, emailEnabled: false, ...flags })
    .onConflictDoUpdate({ target: notificationSettings.userId, set: { ...flags, updatedAt: new Date() } });
  revalidatePath("/settings");
}

export async function setLanguagePreference(input: string) {
  const me = await requireUser();
  const locale = z.enum(routing.locales).parse(input);
  await db.update(users).set({ languagePreference: locale, updatedAt: new Date() }).where(eq(users.id, me.id));
  // Til NEXT_LOCALE kukisiga ham yoziladi: sahifa yangilanganda va keyingi kirişda şu til oçiladi.
  try {
    (await cookies()).set("NEXT_LOCALE", locale, {
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  } catch {}
  revalidatePath("/settings");
}

export async function changePasswordSelf(currentPassword: string, newPassword: string): Promise<ActionResult> {
  const me = await requireUser();
  const row = await db.select().from(users).where(eq(users.id, me.id)).limit(1);
  if (row.length === 0) return { ok: false, error: "not_found" };
  const valid = await verifyPassword(currentPassword, row[0].passwordHash);
  if (!valid) return { ok: false, error: "wrong_password" };
  if (newPassword.length < 8) return { ok: false, error: "too_short" };
  await db.update(users).set({ passwordHash: await hashPassword(newPassword) }).where(eq(users.id, me.id));
  return { ok: true };
}

export async function start2faSetup(): Promise<{ qr: string; secret: string }> {
  const me = await requireUser();
  const secret = generateTwoFactorSecret();
  await db.update(users).set({ twoFactorSecret: secret }).where(eq(users.id, me.id));
  const qr = await buildOtpAuthQr(me.email, secret);
  return { qr, secret };
}

export async function confirm2fa(token: string): Promise<ActionResult> {
  const me = await requireUser();
  const row = await db.select().from(users).where(eq(users.id, me.id)).limit(1);
  if (row.length === 0 || !row[0].twoFactorSecret) return { ok: false, error: "not_setup" };
  if (!verifyTotp(token, row[0].twoFactorSecret)) return { ok: false, error: "invalid_code" };
  await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, me.id));
  revalidatePath("/settings");
  return { ok: true };
}

export async function disable2fa(token: string): Promise<ActionResult> {
  const me = await requireUser();
  const row = await db.select().from(users).where(eq(users.id, me.id)).limit(1);
  if (row.length === 0) return { ok: true };
  if (row[0].twoFactorEnabled && row[0].twoFactorSecret) {
    if (!verifyTotp(token, row[0].twoFactorSecret)) return { ok: false, error: "invalid_code" };
  }
  await db
    .update(users)
    .set({ twoFactorEnabled: false, twoFactorSecret: null })
    .where(eq(users.id, me.id));
  revalidatePath("/settings");
  return { ok: true };
}
