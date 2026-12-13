import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Orijinalin özel yazı boyutları (globals.css @utility). Tanıtılmazsa tailwind-merge bunları renk sanıp
// sonraki "text-text-muted" gibi bir renk sınıfı yüzünden siler (ör. rapor tablosu başlıkları 14px kalıyordu).
const twMerge = extendTailwindMerge({ extend: { classGroups: { "font-size": [{ text: ["h1", "h2", "h3", "crm", "body", "caption"] }] } } });

export const cn = (...v: ClassValue[]) => twMerge(clsx(v));

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toLocaleUpperCase("tr")).join("");

const tl2 = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Orijinal biçim: 1.500,00 ₺ */
const tl = { format: (n: number) => `${tl2.format(n)} ₺` };
export const formatMoney = (v: number | string | null | undefined) => tl.format(Number(v ?? 0));

const dt = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
export const formatDate = (v: Date | string | null | undefined) => (v ? dt.format(new Date(v)) : "—");

const dtt = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const formatDateTime = (v: Date | string | null | undefined) => (v ? dtt.format(new Date(v)) : "—");

/** Yerel (Türkiye) takvim günü "YYYY-AA-GG" — toISOString UTC'ye kaydığı için kullanılmaz */
export const localDate = (d = new Date(), addDays = 0) => {
  const x = new Date(d.getTime() + addDays * 86400000);
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul" }).format(x);
};
