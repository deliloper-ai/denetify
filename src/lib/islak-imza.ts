import "server-only";
import sharp from "sharp";
import { and, desc, eq, ilike, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { readStored, storeBuffer } from "@/lib/storage";

/* Orijinal /api/profile/wet-signature uçları + islak-imza.js "hesap" fonksiyonlarının sunucu karşılığı. */
export const KONST = {
  box_w_mm: 60, box_h_mm: 14, page_w_mm: 210, page_h_mm: 297,
  ranges: {
    offset_x_mm: { min: -30, max: 30, def: 0 }, offset_y_mm: { min: -10, max: 10, def: 0 }, width_mm: { min: 8, max: 60, def: 30 },
    page_x_mm: { min: -210, max: 210, def: 140 }, page_y_mm: { min: -297, max: 297, def: 250 }, page_width_mm: { min: 8, max: 150, def: 40 },
    rotate_deg: { min: -30, max: 30, def: 0 }, opacity_pct: { min: 40, max: 100, def: 100 },
  },
  choices: {
    mode: ["kutu", "sayfa"], pages: ["son", "tum"], anchor: ["sayfa", "hucre", "tablo", "bosluk", "altbilgi"],
    align: ["sol-ust", "ust", "sag-ust", "sol", "orta", "sag", "sol-alt", "alt", "sag-alt"],
  },
} as const;
export type ImzaAyar = { [K in keyof typeof KONST.ranges]: number } & { mode: string; pages: string; anchor: string; align: string };
const VARSAYILAN: Record<string, unknown> = { offset_x_mm: 0, offset_y_mm: 0, width_mm: 30, page_x_mm: 140, page_y_mm: 250, page_width_mm: 40, rotate_deg: 0, opacity_pct: 100, mode: "kutu", pages: "son", anchor: "sayfa", align: "sol-ust" };

const kisit = (e: number, t: number, n: number) => Math.max(t, Math.min(n, e));
/** islak-imza.js normalize (c) */
export function normalize(e: Record<string, unknown> | null | undefined): ImzaAyar {
  const n: Record<string, unknown> = {};
  for (const [k, r] of Object.entries(KONST.ranges)) {
    const a = e ? e[k] : null;
    n[k] = a != null && a !== "" && isFinite(Number(a)) ? Math.round(kisit(Number(a), r.min, r.max) * 10) / 10 + 0 : r.def;
  }
  for (const [k, ch] of Object.entries(KONST.choices)) { const a = e ? e[k] : null; n[k] = (ch as readonly string[]).includes(a as string) ? a : ch[0]; }
  return n as ImzaAyar;
}
/** islak-imza.js eskiKutuCevir (l): eski "kutu" kipini "sayfa" kipine (kendi hücreye göre) çevirir */
export function eskiKutuCevir(e: Record<string, unknown> | null | undefined): ImzaAyar {
  const n = normalize(e);
  return n.mode === "sayfa" ? n : normalize({ ...n, mode: "sayfa", anchor: "hucre", align: "orta", page_x_mm: n.offset_x_mm, page_y_mm: n.offset_y_mm, page_width_mm: n.width_mm });
}

const tarihYaz = (d: Date) => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d).replace(",", "");

type K = { id: number; tenantId: number };
async function kullanici(k: K) {
  const [u] = await db.select().from(schema.users).where(and(eq(schema.users.id, k.id), eq(schema.users.tenantId, k.tenantId))).limit(1);
  return u;
}

export async function imzaDurumu(k: K, bakanId = k.id) {
  const u = await kullanici(k);
  let son: Record<string, unknown> | null = null;
  if (u.wetSignatureMeta) {
    const m = u.wetSignatureMeta;
    const [kim] = await db.select({ ad: schema.users.name }).from(schema.users).where(eq(schema.users.id, m.kimId));
    son = { tarih: m.tarih, kim: kim?.ad ?? null, kendi: m.kimId === bakanId, silindi: !!m.silindi };
  }
  return { has_image: !!u.signaturePath, enabled: !!u.signaturePath && u.wetSignatureEnabled, settings: normalize(u.wetSignatureSettings ?? VARSAYILAN), son_degisiklik: son };
}

const meta = (kimId: number, silindi = false) => ({ tarih: tarihYaz(new Date()), kimId, ...(silindi ? { silindi } : {}) });
const ayarAl = (g: Record<string, unknown>) => { const o: Record<string, unknown> = {}; for (const k of [...Object.keys(KONST.ranges), ...Object.keys(KONST.choices)]) if (k in g) o[k] = g[k]; return o; };

/** Kâğıt zeminini temizler: açık pikseller saydamlaşır, mürekkep korunur; kenar boşlukları kırpılır. */
export async function zeminTemizle(buf: Buffer) {
  const { data, info } = await sharp(buf).rotate().resize({ width: 1400, height: 700, fit: "inside", withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const a = l >= 225 ? 0 : l <= 140 ? 255 : Math.round(((225 - l) / 85) * 255);
    data[i + 3] = Math.min(data[i + 3], a);
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer();
}

type Sonuc = { durum: number; govde: Record<string, unknown> };
const hata = (durum: number, alan: string, m: string): Sonuc => ({ durum, govde: { success: false, message: m, errors: { [alan]: [m] } } });

export async function imzaYukle(k: K, fd: FormData): Promise<Sonuc> {
  const f = fd.get("image");
  if (!(f instanceof File) || !f.size) return hata(422, "image", "İmza görseli seçin.");
  if (!["image/png", "image/jpeg", "image/webp"].includes(f.type)) return hata(422, "image", "İmza görseli PNG, JPG veya WebP olmalıdır.");
  if (f.size > 2 * 1024 * 1024) return hata(422, "image", "İmza görseli en çok 2 MB olabilir.");
  if (fd.get("consent") !== "1") return hata(422, "consent", "İmzanın yalnızca raporlarda kullanılmasını kabul etmelisiniz.");
  let png: Buffer;
  try { png = await zeminTemizle(Buffer.from(await f.arrayBuffer())); } catch { return hata(422, "image", "Görsel okunamadı. Başka bir dosya deneyin."); }
  const s = await storeBuffer(k.tenantId, png, "islak-imza.png", "image/png", { ownerType: "user", ownerId: k.id, category: "wet-signature" });
  const g: Record<string, unknown> = {}; fd.forEach((v, key) => { g[key] = String(v); });
  await db.update(schema.users).set({ signaturePath: s.storagePath, wetSignatureSettings: normalize(ayarAl(g)), wetSignatureMeta: meta(k.id), updatedAt: new Date() }).where(eq(schema.users.id, k.id));
  await audit({ tenantId: k.tenantId, entityType: "user", entityId: k.id, action: "wet_signature_uploaded", actorUserId: k.id });
  return { durum: 200, govde: { success: true, data: await imzaDurumu(k) } };
}

export async function imzaAyarKaydet(k: K, g: Record<string, unknown>): Promise<Sonuc> {
  const u = await kullanici(k);
  if (!u.signaturePath) return hata(422, "image", "Önce bir imza görseli yükleyin.");
  await db.update(schema.users).set({ wetSignatureEnabled: !!g.enabled, wetSignatureSettings: normalize(ayarAl(g)), wetSignatureMeta: meta(k.id), updatedAt: new Date() }).where(eq(schema.users.id, k.id));
  await audit({ tenantId: k.tenantId, entityType: "user", entityId: k.id, action: "wet_signature_settings", actorUserId: k.id });
  return { durum: 200, govde: { success: true, data: await imzaDurumu(k) } };
}

export async function imzaSil(k: K): Promise<Sonuc> {
  await db.update(schema.users).set({ signaturePath: null, wetSignatureEnabled: false, wetSignatureMeta: meta(k.id, true), updatedAt: new Date() }).where(eq(schema.users.id, k.id));
  await audit({ tenantId: k.tenantId, entityType: "user", entityId: k.id, action: "wet_signature_deleted", actorUserId: k.id });
  return { durum: 200, govde: { success: true, data: await imzaDurumu(k) } };
}

export async function imzaGorseli(k: K) {
  const u = await kullanici(k);
  if (!u.signaturePath) return null;
  return readStored(u.signaturePath).catch(() => null);
}

/** Önizlemede seçilebilen şablonlar: raporu olan şablonlar (orijinal /templates ile aynı biçim) */
export async function imzaSablonlari(tenantId: number, q: string, page: number) {
  const per = 20;
  const rows = await db.selectDistinct({ id: schema.reportTemplates.id, name: schema.reportTemplates.name }).from(schema.reports)
    .innerJoin(schema.reportTemplateVersions, eq(schema.reportTemplateVersions.id, schema.reports.templateVersionId))
    .innerJoin(schema.reportTemplates, eq(schema.reportTemplates.id, schema.reportTemplateVersions.templateId))
    .where(and(eq(schema.reports.tenantId, tenantId), isNull(schema.reports.deletedAt), q ? ilike(schema.reportTemplates.name, `%${q}%`) : undefined))
    .orderBy(schema.reportTemplates.name).limit(per + 1).offset((Math.max(1, page) - 1) * per);
  return { success: true, data: rows.slice(0, per), more: rows.length > per };
}

/** Önizleme için örnek rapor: seçilen şablonun en son raporu */
export async function ornekRaporId(tenantId: number, sablonId: number | null) {
  const [r] = await db.select({ id: schema.reports.id, sablon: schema.reportTemplateVersions.templateId }).from(schema.reports)
    .innerJoin(schema.reportTemplateVersions, eq(schema.reportTemplateVersions.id, schema.reports.templateVersionId))
    .where(and(eq(schema.reports.tenantId, tenantId), isNull(schema.reports.deletedAt), sablonId ? eq(schema.reportTemplateVersions.templateId, sablonId) : undefined))
    .orderBy(desc(sql`${schema.reports.status} = 'completed'`), desc(schema.reports.id)).limit(1);
  return r ?? null;
}

/* ---- Rapor PDF'ine basma ----
   Orijinal, ölçülen alan kutusuna (o) göre sayfaYerlesim (f) hesaplıyor. Biz aynı hizalamayı bağlantı öğesinin
   içinde CSS calc ile yapıyoruz: left = (ax+1)/2·(100% − w) + x ; top = (ay+1)/2·(100% − h) + y. */
export type ImzaBaski = { dataUrl: string; oran: number; ayar: ImzaAyar };
export async function imzaBaskisi(userId: number, gecersizSay = false): Promise<ImzaBaski | null> {
  const [u] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!u?.signaturePath || (!u.wetSignatureEnabled && !gecersizSay)) return null;
  const buf = await readStored(u.signaturePath).catch(() => null);
  if (!buf) return null;
  const m = await sharp(buf).metadata();
  return { dataUrl: `data:image/png;base64,${buf.toString("base64")}`, oran: m.width && m.height ? m.height / m.width : 1 / 3, ayar: eskiKutuCevir(u.wetSignatureSettings ?? VARSAYILAN) };
}
export function imzaImg(b: ImzaBaski) {
  const a = b.ayar, i = (KONST.choices.align as readonly string[]).indexOf(a.align);
  const ax = (i % 3) - 1, ay = Math.floor(i / 3) - 1;
  const w = Math.min(a.page_width_mm, KONST.page_w_mm, KONST.page_h_mm / b.oran), h = w * b.oran;
  const left = `calc(${(ax + 1) / 2} * (100% - ${w}mm) + ${a.page_x_mm}mm)`, top = `calc(${(ay + 1) / 2} * (100% - ${h}mm) + ${a.page_y_mm}mm)`;
  const pos = a.anchor === "sayfa" ? (a.pages === "tum" ? "fixed" : "absolute") : "absolute";
  return `<img class="islak-imza" alt="" src="${b.dataUrl}" style="position:${pos};left:${left};top:${top};width:${w}mm;height:${h}mm;${a.rotate_deg ? `transform:rotate(${a.rotate_deg}deg);` : ""}opacity:${a.opacity_pct / 100};z-index:5;pointer-events:none">`;
}
