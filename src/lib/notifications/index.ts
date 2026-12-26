import "server-only";
import { and, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { sendMail } from "@/lib/email";
import { publishNotification } from "@/lib/realtime/bus";
import { deliverNotification, type DeliverArgs } from "./deliver";

export type NotifyArgs = DeliverArgs;

/**
 * Ilova tomonidagi notify: umumiy yadro orqali ilova içida + email + Telegram
 * yetkazib beradi, soröv doirasidagi db singletoni va SMTP mailer'dan
 * foydalanadi. Cron worker deliverNotification() ni öz db'si bilan
 * töğridan-töğri çaqiradi (qarang: scripts/worker.ts).
 */
export async function notify(args: NotifyArgs): Promise<void> {
  await deliverNotification(db, args, (opts) => sendMail(opts));
  // Real vaqtli signal — SSE orqali qo'ng'iroqni darhol yangilaydi (fallback: 60s polling).
  for (const uid of new Set(args.userIds)) publishNotification(uid);
}

/**
 * Hamma "öqildi" funksiyalari faqat haqiqatan öqilmagan qatorlarni yangilaydi (eski
 * readAt saqlanadi) va nechta özgarganini qaytaradi. Biror narsa özgarsa, SSE orqali
 * signal yuboriladi: boşqa vkladkalardagi qöngiroq hisoblagiçi ham darhol yangilanadi.
 */
async function markWhere(userId: string, extra?: SQL): Promise<number> {
  const rows = await db
    .update(notifications)
    .set({ isRead: true, readAt: new Date() })
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false), extra))
    .returning({ id: notifications.id });
  if (rows.length > 0) publishNotification(userId);
  return rows.length;
}

export function markAllAsRead(userId: string): Promise<number> {
  return markWhere(userId);
}

export function markOneAsRead(userId: string, id: string): Promise<number> {
  return markWhere(userId, sql`${notifications.id} = ${id}`);
}

/**
 * Foydalanuvçi bildirişnoma havolasidagi sahifani özi oçganda (masalan, topşiriqni
 * röyxatdan, qöngiroqni bosmasdan) şu sahifaga tegişli bildirişnomalar ham öqilgan
 * bölişi kerak. Havoladagi ?query va #hash taşlab soliştiriladi.
 */
export function markReadByPath(userId: string, path: string): Promise<number> {
  return markWhere(userId, sql`regexp_replace(${notifications.link}, '[?#].*$', '') = ${path}`);
}
