import "server-only";
import nodemailer from "nodemailer";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

export type Mail = { to: string[]; subject: string; html: string; replyTo?: string; attachments?: { filename: string; content: Buffer }[] };

/**
 * SMTP_URL tanımlıysa gerçek gönderim; değilse (yerel geliştirme) storage/outbox.log dosyasına yazar.
 */
export async function sendMail(m: Mail) {
  if (process.env.SMTP_URL) {
    const t = nodemailer.createTransport(process.env.SMTP_URL);
    await t.sendMail({ from: process.env.MAIL_FROM ?? "no-reply@localhost", to: m.to, subject: m.subject, html: m.html, replyTo: m.replyTo, attachments: m.attachments });
    return { delivered: true };
  }
  const dir = path.resolve(process.env.STORAGE_DIR ?? "storage");
  await mkdir(dir, { recursive: true });
  await appendFile(path.join(dir, "outbox.log"),
    `\n=== ${new Date().toISOString()} ===\nTo: ${m.to.join(", ")}\nSubject: ${m.subject}\nAttachments: ${(m.attachments ?? []).map((a) => a.filename).join(", ")}\n\n${m.html}\n`);
  return { delivered: false };
}

export const appUrl = (host: string | null) => `${process.env.NODE_ENV === "production" ? "https" : "http"}://${host ?? "localhost:3000"}`;
