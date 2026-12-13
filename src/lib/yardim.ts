/* Yardım & Destek (orijinal /help, /help/{slug}, /api/help/articles). Makaleler global (tenant_id null) ya da kiracıya özel. */
import { and, asc, eq, isNull, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";

const t = schema.helpArticles;
type Satir = typeof t.$inferSelect;

/** Orijinal arama büyük/küçük harf ve Türkçe karakter duyarsız (şifre = SIFRE = sifre); başlık, içerik ve etiketlerde arar. */
const KAYNAK = "şŞıIİğĞüÜöÖçÇ", HEDEF = "ssiiigguuoocc";
const katla = (s: string) => s.replace(/[şŞıIİğĞüÜöÖçÇ]/g, (c) => HEDEF[KAYNAK.indexOf(c)]).toLowerCase();
const sqlKatla = (x: SQL) => sql`lower(translate(${x}, ${KAYNAK}, ${HEDEF}))`;

const gorunur = (tenantId: number) => and(eq(t.isPublished, true), or(isNull(t.tenantId), eq(t.tenantId, tenantId)));

/** Laravel JSON tarih biçimi: 2026-12-07T08:38:34.000000Z */
const lt = (d: Date) => d.toISOString().replace(/\.(\d{3})Z$/, ".$1000Z");

export function makaleJson(m: Satir) {
  return {
    id: m.id, title: m.title, slug: m.slug, content: m.bodyMd, category: m.category, tags: m.tags,
    view_count: m.views, is_active: m.isPublished, order: m.sortOrder, created_at: lt(m.createdAt), updated_at: lt(m.updatedAt),
  };
}

/** Orijinal kategori sırası (MySQL unicode_ci): İ→I, ı "i"den sonra. */
const siraAnahtari = (s: string) => s.replace(/İ/g, "I").replace(/ı/g, "i￿").replace(/[şŞğĞüÜöÖçÇ]/g, (c) => HEDEF[KAYNAK.indexOf(c)]).toLowerCase();
export async function kategoriler(tenantId: number) {
  const r = await db.selectDistinct({ c: t.category }).from(t).where(gorunur(tenantId));
  return r.map((x) => x.c).sort((a, b) => (siraAnahtari(a) < siraAnahtari(b) ? -1 : siraAnahtari(a) > siraAnahtari(b) ? 1 : 0));
}

export async function makaleler(tenantId: number, o: { page?: number; per_page?: number; search?: string; category?: string }) {
  const per = Math.min(100, Math.max(1, o.per_page || 12));
  const kosul: (SQL | undefined)[] = [gorunur(tenantId)];
  if (o.category) kosul.push(eq(t.category, o.category));
  const q = (o.search ?? "").trim();
  if (q) {
    const desen = `%${katla(q).replace(/[\\%_]/g, (c) => "\\" + c)}%`;
    kosul.push(or(sql`${sqlKatla(sql`${t.title}`)} like ${desen}`, sql`${sqlKatla(sql`${t.bodyMd}`)} like ${desen}`, sql`${sqlKatla(sql`${t.tags}::text`)} like ${desen}`));
  }
  const w = and(...kosul);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(t).where(w);
  const last = Math.max(1, Math.ceil(n / per));
  const page = Math.max(1, o.page || 1);
  const rows = await db.select().from(t).where(w).orderBy(asc(t.sortOrder), asc(t.id)).limit(per).offset((page - 1) * per);
  const from = rows.length ? (page - 1) * per + 1 : null;
  return {
    articles: rows.map(makaleJson),
    pagination: { current_page: page, last_page: last, per_page: per, total: n, from, to: from === null ? null : from + rows.length - 1 },
  };
}

/** Carbon 3 diffForHumans (tr): "0 saniye önce", "4 gün önce" */
export function once(d: Date, simdi = new Date()) {
  const s = Math.max(0, Math.floor((simdi.getTime() - d.getTime()) / 1000));
  const b: [number, string][] = [[31536000, "yıl"], [2592000, "ay"], [604800, "hafta"], [86400, "gün"], [3600, "saat"], [60, "dakika"]];
  for (const [n, ad] of b) if (s >= n) return `${Math.floor(s / n)} ${ad} önce`;
  return `${s} saniye önce`;
}

/** Detay: görüntülenme +1 (orijinalde increment updated_at'i de yeniler); ekranda yeni sayı, önceki updated_at gösterilir. */
export async function makaleGoruntule(tenantId: number, slug: string) {
  const [m] = await db.select().from(t).where(and(gorunur(tenantId), eq(t.slug, slug))).orderBy(sql`${t.tenantId} nulls last`).limit(1);
  if (!m) return null;
  await db.update(t).set({ views: sql`${t.views} + 1`, updatedAt: new Date() }).where(eq(t.id, m.id));
  return { ...m, views: m.views + 1, zaman: once(m.updatedAt) };
}
