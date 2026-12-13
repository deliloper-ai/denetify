import "server-only";
import { and, count, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { myOpenReports } from "@/lib/report-scope";
import { gunlukHatirlatmalar } from "@/lib/hatirlatma-bildirim";

/* Orijinal bildirim zili + /admin/notifications ile aynı veri biçimi.
   Orijinalde "group" = bizim `type` sütunu, "type" = bizim `level` sütunu. */
export type ZilBildirim = { id: string; group: string; type: string; title: string; message: string; url: string | null; read: boolean; created_at: string };

const N = schema.notifications;
const gun = (d: Date) => new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 10); // Europe/Istanbul (UTC+3, yaz saati yok)
const satir = (r: typeof N.$inferSelect): ZilBildirim => ({ id: String(r.id), group: r.type, type: r.level, title: r.title, message: r.body ?? "", url: r.url, read: !!r.readAt, created_at: gun(r.createdAt) });

/** Doldurulacak rapor sayısından üretilen anlık bildirim (DB'de tutulmaz; orijinaldeki "report_fill:<kullanıcı>:<gün>"). */
async function hesaplananlar(u: { id: number; tenantId: number }): Promise<ZilBildirim[]> {
  const R = schema.reports;
  const [{ n }] = await db.select({ n: count() }).from(R).where(and(eq(R.tenantId, u.tenantId), isNull(R.deletedAt), isNull(R.cancelledAt), myOpenReports(u.id)));
  if (!n) return [];
  return [{ id: `report_fill:${u.id}:${gun(new Date())}`, group: "report_fill", type: "info", title: "Doldurulacak Rapor", message: `Doldurmanız gereken ${n} rapor bulunmaktadır.`, url: "/admin/reports/my", read: false, created_at: gun(new Date()) }];
}

/** Zil menüsü: son kayıtlar + anlık bildirimler, gün sırasıyla (aynı günde kayıtlı olanlar önce). */
export async function zilListesi(u: { id: number; tenantId: number; name?: string; can?: (k: string) => boolean }) {
  if (u.can) await gunlukHatirlatmalar({ id: u.id, tenantId: u.tenantId, name: u.name ?? "", can: u.can }).catch((e) => console.error("hatırlatma", e));
  const [kay, hes, [{ n }]] = await Promise.all([
    db.select().from(N).where(and(eq(N.tenantId, u.tenantId), eq(N.userId, u.id))).orderBy(desc(N.createdAt), desc(N.id)).limit(20),
    hesaplananlar(u),
    db.select({ n: count() }).from(N).where(and(eq(N.tenantId, u.tenantId), eq(N.userId, u.id), isNull(N.readAt))),
  ]);
  const liste = kay.map(satir);
  for (const h of hes) { const i = liste.findIndex((x) => x.created_at < h.created_at); if (i < 0) liste.push(h); else liste.splice(i, 0, h); }
  return { bildirimler: liste, okunmamis: n + hes.length };
}

/** /api/notifications/history: sayfalı geçmiş (yalnız kayıtlı bildirimler). */
export async function gecmis(u: { id: number; tenantId: number }, sayfa: number, filtre: string, adet = 20) {
  const kosul = and(eq(N.tenantId, u.tenantId), eq(N.userId, u.id), filtre === "unread" ? isNull(N.readAt) : filtre === "read" ? isNotNull(N.readAt) : undefined);
  const [[{ toplam }], [{ okunmamis }]] = await Promise.all([
    db.select({ toplam: count() }).from(N).where(kosul),
    db.select({ okunmamis: count() }).from(N).where(and(eq(N.tenantId, u.tenantId), eq(N.userId, u.id), isNull(N.readAt))),
  ]);
  const son = Math.max(1, Math.ceil(toplam / adet)), s = Math.min(Math.max(1, sayfa), son);
  const kay = await db.select().from(N).where(kosul).orderBy(desc(N.createdAt), desc(N.id)).limit(adet).offset((s - 1) * adet);
  return {
    status: "success",
    data: kay.map((r) => ({ ...satir(r), created_at: new Date(r.createdAt.getTime() + 3 * 3600_000).toISOString().slice(0, 19).replace("T", " ") })),
    meta: { current_page: s, last_page: son, per_page: adet, total: toplam, unread_total: okunmamis },
  };
}

export async function okunduIsaretle(u: { id: number; tenantId: number }, id: string) {
  if (!/^\d+$/.test(id)) return true; // anlık bildirimler (report_fill:…) kayıtlı değildir
  await db.update(N).set({ readAt: new Date() }).where(and(eq(N.id, Number(id)), eq(N.tenantId, u.tenantId), eq(N.userId, u.id), isNull(N.readAt)));
  return true;
}

export async function tumunuOkundu(u: { id: number; tenantId: number }) {
  await db.update(N).set({ readAt: new Date() }).where(and(eq(N.tenantId, u.tenantId), eq(N.userId, u.id), isNull(N.readAt)));
}
