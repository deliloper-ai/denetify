import "server-only";
/* Orijinal /api/offer-templates uçları (liste: datatables biçimi, önizleme, silme). */
import { and, asc, count, desc, eq, ilike, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";
import { offerPdfHtml } from "@/lib/offer-pdf";

const OT = schema.offerTemplates, O = schema.offers;
const lt = (d: Date) => d.toISOString().replace(/\.(\d{3})Z$/, ".$1000Z");
const benzer = (v: string) => `%${v.replace(/[\\%_]/g, (x) => "\\" + x)}%`;

export async function teklifTaslakListe(T: number, q: Record<string, string>) {
  const start = Math.max(0, Number(q.start) || 0), length = Math.min(100, Math.max(1, Number(q.length) || 25));
  const s = (q["search[value]"] ?? "").trim();
  const taban = and(eq(OT.tenantId, T), isNull(OT.deletedAt));
  const k = and(taban, s ? ilike(OT.name, benzer(s)) : undefined);
  const [[{ t }], [{ f }], rows, [ilk]] = await Promise.all([
    db.select({ t: count() }).from(OT).where(taban),
    db.select({ f: count() }).from(OT).where(k),
    db.select().from(OT).where(k).orderBy(desc(OT.createdAt), desc(OT.id)).limit(length).offset(start),
    db.select({ id: OT.id }).from(OT).where(taban).orderBy(asc(OT.id)).limit(1),
  ]);
  return {
    success: true,
    data: rows.map((r) => ({
      id: r.id, user_id: r.createdBy, name: r.name,
      // varsayılan: kurulumla gelen ilk taslak; müşteri yanıtı: yanıt metni tanımlıysa
      is_default: r.id === ilk?.id, allow_customer_response: !!r.customerResponseHtml,
      created_at: lt(r.createdAt), updated_at: lt(r.updatedAt),
    })),
    recordsTotal: Number(t), recordsFiltered: Number(f), draw: Number(q.draw) || 0,
  };
}

/** Orijinal önizleme: taslak, firmanın ilk teklifi örnek alınarak teklif formu HTML'i olarak gösterilir. */
export async function teklifTaslakOnizle(T: number, id: number, base: string) {
  const [sablon] = await db.select().from(OT).where(and(eq(OT.id, id), eq(OT.tenantId, T), isNull(OT.deletedAt)));
  if (!sablon) return { durum: 404, json: { status: "error", message: "Taslak bulunamadı." } };
  const [ornek] = await db.select({ id: O.id }).from(O).where(and(eq(O.tenantId, T), isNull(O.deletedAt))).orderBy(asc(O.id)).limit(1);
  if (!ornek) return { durum: 422, json: { status: "error", message: "Önizleme için en az bir teklif bulunmalıdır." } };
  const doc = await offerPdfHtml(T, ornek.id, base, sablon);
  if (!doc) return { durum: 422, json: { status: "error", message: "Önizleme oluşturulamadı." } };
  return { durum: 200, json: { status: "success", html: doc.html } };
}

export async function teklifTaslakSil(T: number, userId: number, id: number) {
  const [r] = await db.update(OT).set({ deletedAt: new Date() }).where(and(eq(OT.id, id), eq(OT.tenantId, T), isNull(OT.deletedAt))).returning({ id: OT.id });
  if (!r) return { durum: 404, json: { success: false, message: "Taslak bulunamadı." } };
  await audit({ tenantId: T, entityType: "offer_template", entityId: id, action: "deleted", actorUserId: userId });
  return { durum: 200, json: { success: true, message: "Taslak silindi." } };
}
