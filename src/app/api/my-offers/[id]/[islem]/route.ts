import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { audit } from "@/lib/audit";
import { portalTeklif } from "@/lib/portal/teklif";
import { localDate } from "@/lib/utils";

/** Orijinal POST /api/my-offers/{id}/approve | reject (gövde: { note? }) */
export async function POST(req: Request, ctx: RouteContext<"/api/my-offers/[id]/[islem]">) {
  const p = await ctx.params;
  if (p.islem !== "approve" && p.islem !== "reject") return Response.json({ success: false, message: "Geçersiz işlem." }, { status: 404 });
  const onay = p.islem === "approve";
  const { u, r } = await apiUser(onay ? "offers.approve_own" : "offers.reject_own");
  if (!u) return r;
  const t = await portalTeklif(u, Number(p.id));
  if (!t) return Response.json({ success: false, message: "Teklif bulunamadı." }, { status: 404 });
  const { o } = t;
  if (o.status !== "sent") return Response.json({ success: false, message: "Bu teklif için zaten yanıt verilmiş." }, { status: 422 });
  if (o.validUntil < localDate()) return Response.json({ success: false, message: "Teklifin geçerlilik süresi dolmuş." }, { status: 422 });
  const govde = await req.json().catch(() => ({})) as { note?: unknown };
  const not = onay ? null : String(govde.note ?? "").trim().slice(0, 1000) || null;
  const durum = onay ? "approved" : "rejected";
  await db.update(schema.offers).set({ status: durum, decidedAt: new Date(), decisionNote: not }).where(eq(schema.offers.id, o.id));
  await audit({ tenantId: u.tenantId, entityType: "offer", entityId: o.id, action: durum, actorUserId: u.id, meta: { note: not, portal: true } });
  if (o.preparedBy) await db.insert(schema.notifications).values({
    tenantId: u.tenantId, userId: o.preparedBy, type: `offer_${durum}`,
    title: `${o.no} numaralı teklif ${onay ? "onaylandı" : "reddedildi"}`, body: `${u.name}${not ? `: ${not}` : ""}`, url: `/admin/offers/${o.id}`,
  });
  return Response.json({ success: true, message: onay ? "Teklif onaylandı." : "Teklif reddedildi." });
}
