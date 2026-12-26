import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { APP_NAME, appNameFor } from "@/lib/brand";

let cached: Transporter | null = null;

/** Poçta ulanganmi. Ulanmagan serverda xat yuborişga urinilmaydi (lokal işda mailpit kutadi). */
export function mailConfigured(): boolean {
  return !!process.env.SMTP_HOST || process.env.NODE_ENV !== "production";
}

export function getTransporter(): Transporter {
  if (cached) return cached;
  const host = process.env.SMTP_HOST ?? "localhost";
  const port = Number(process.env.SMTP_PORT ?? 1025);
  const secure = process.env.SMTP_SECURE === "true";
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  cached = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user && pass ? { user, pass } : undefined,
  });
  return cached;
}

export type MailAttachment = { filename: string; content: Buffer; contentType?: string };

export async function sendMail(opts: { to: string; subject: string; html: string; text?: string; attachments?: MailAttachment[] }) {
  if (!mailConfigured()) return;
  const from = process.env.SMTP_FROM ?? `${APP_NAME} <no-reply@ijro-platform.local>`;
  const tx = getTransporter();
  return tx.sendMail({ from, ...opts });
}

export function renderInvitationEmail(fullName: string, link: string, locale: string): { subject: string; html: string } {
  const app = appNameFor(locale);
  const subjects: Record<string, string> = {
    "uz-latn": `${app} tizimiga taklif`,
    "uz-cyrl": `${app} тизимига таклиф`,
    ru: `Приглашение в ${app}`,
    en: `Invitation to ${app}`,
  };
  const bodies: Record<string, string> = {
    "uz-latn": `Salom, ${fullName}! Sizni ${app} tizimiga taklif qilamiz.`,
    "uz-cyrl": `Салом, ${fullName}! Сизни ${app} тизимига таклиф қиламиз.`,
    ru: `Здравствуйте, ${fullName}! Вас приглашают в систему ${app}.`,
    en: `Hello, ${fullName}! You are invited to the ${app} system.`,
  };
  const subject = subjects[locale] ?? subjects["en"];
  const greeting = bodies[locale] ?? bodies["en"];
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;">
      <h2 style="color:#005392;">${app}</h2>
      <p>${greeting}</p>
      <p><a href="${link}" style="display:inline-block;background:#005392;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;">Accept invitation</a></p>
      <p style="color:#6B7280;font-size:13px;">If the button does not work, open this link: <br/>${link}</p>
    </div>`;
  return { subject, html };
}

export function renderPasswordResetEmail(fullName: string, link: string, locale: string) {
  const subjects: Record<string, string> = {
    "uz-latn": "Parolni tiklash",
    "uz-cyrl": "Паролни тиклаш",
    ru: "Восстановление пароля",
    en: "Reset your password",
  };
  const subject = subjects[locale] ?? subjects["en"];
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;">
      <h2 style="color:#005392;">${appNameFor(locale)}</h2>
      <p>${fullName},</p>
      <p>${subject}:</p>
      <p><a href="${link}" style="display:inline-block;background:#005392;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;">${subject}</a></p>
      <p style="color:#6B7280;font-size:13px;">${link}</p>
    </div>`;
  return { subject, html };
}

export function renderNewDeviceLoginEmail(fullName: string, ip: string | null, ua: string | null, locale: string) {
  const subjects: Record<string, string> = {
    "uz-latn": "Yangi qurilmadan kirish",
    "uz-cyrl": "Янги қурилмадан кириш",
    ru: "Вход с нового устройства",
    en: "New device login",
  };
  const subject = subjects[locale] ?? subjects["en"];
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:auto;padding:24px;">
      <h2 style="color:#005392;">${subject}</h2>
      <p>${fullName},</p>
      <p>IP: ${ip ?? "-"}<br/>User agent: ${ua ?? "-"}</p>
    </div>`;
  return { subject, html };
}
