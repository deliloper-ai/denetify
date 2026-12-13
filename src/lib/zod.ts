import { z } from "zod";

/** Form alanları için yardımcılar: boş string → null, "on" → true, sayı dönüşümü */
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : typeof v === "string" ? v.trim() : v);

export const req = (msg = "Bu alan zorunludur.") => z.string({ error: msg }).trim().min(1, msg);
export const opt = () => z.preprocess(blank, z.string().optional()).transform((v) => v ?? null);
export const optEmail = () => z.preprocess(blank, z.email("Geçerli bir e-posta girin.").optional()).transform((v) => v ?? null);
export const checkbox = () => z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
export const optInt = () => z.preprocess(blank, z.coerce.number().int("Tam sayı girin.").optional()).transform((v) => v ?? null);
export const reqInt = (msg = "Bu alan zorunludur.") => z.preprocess(blank, z.coerce.number({ error: msg }).int());
/** "1.500,50" (TR) ve "1500.50" biçimlerini kabul eder */
const parseMoney = (raw: string) => {
  const v = raw.replace(/[₺\s]/g, "");
  if (v.includes(",")) return v.replace(/\./g, "").replace(",", ".");
  if (/^\d{1,3}(\.\d{3})+$/.test(v)) return v.replace(/\./g, ""); // "2.000" → binlik ayıracı
  return v;
};

export const optMoney = () =>
  z.preprocess((v) => (typeof v === "string" ? blank(parseMoney(v)) : v), z.coerce.number().min(0, "Negatif olamaz.").optional())
    .transform((v) => (v == null ? null : v.toFixed(2)));
export const money = () =>
  z.preprocess((v) => (typeof v === "string" ? blank(parseMoney(v)) ?? "0" : v), z.coerce.number().min(0, "Negatif olamaz."))
    .transform((v) => v.toFixed(2));
/** Çoklu seçim (aynı isimli birden fazla input) → number[] */
export const intList = () =>
  z.preprocess((v) => (v == null || v === "" ? [] : Array.isArray(v) ? v : [v]), z.array(z.coerce.number().int()));
export const phone = () =>
  z.preprocess(blank, z.string().regex(/^[0-9+()\s-]{7,20}$/, "Geçerli bir telefon girin.").optional()).transform((v) => v ?? null);
