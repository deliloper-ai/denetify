import { and, asc, desc, eq, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { audit } from "@/lib/audit";
import { teklifBul } from "@/lib/teklif-api";
import { localDate } from "@/lib/utils";
import { createWorkOrder } from "@/lib/work-orders";

type Govde = { assigned_personnel?: { user_id: number; contract_id?: string }[]; planned_date?: string; inspection_address?: string; notes?: string };

/** Orijinal POST /api/work-orders/from-offer/{id}: onaylı teklifin kalemleriyle tek adımda iş emri → { success, data: { id, work_order_number } } */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { u, r } = await apiUser("work_orders.create");
  if (r) return r;
  const o = await teklifBul(u, Number((await ctx.params).id));
  if (!o || o.status !== "approved") return Response.json({ success: false, message: "Teklif bulunamadı ya da onaylı değil." }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as Govde;
  const personel = (b.assigned_personnel ?? []).filter((p) => Number(p.user_id) > 0);
  if (!personel.length) return Response.json({ success: false, message: "En az bir personel seçin.", errors: { assigned_personnel: ["En az bir personel seçin."] } }, { status: 422 });
  const gun = /^\d{4}-\d{2}-\d{2}$/.test(b.planned_date ?? "") ? b.planned_date! : localDate();
  const [aktif] = await db.select({ id: schema.workOrders.id, work_order_number: schema.workOrders.no }).from(schema.workOrders)
    .where(and(eq(schema.workOrders.offerId, o.id), isNull(schema.workOrders.deletedAt), ne(schema.workOrders.status, "cancelled"))).orderBy(desc(schema.workOrders.id)).limit(1);
  if (aktif) return Response.json({ success: false, message: `Bu teklif için zaten aktif bir iş emri var: ${aktif.work_order_number}.`, existing_work_order: aktif }, { status: 422 });
  const [c] = await db.select({ address: schema.companies.address }).from(schema.companies).where(eq(schema.companies.id, o.companyId));
  const [br] = o.branchId ? await db.select({ address: schema.companyBranches.address }).from(schema.companyBranches).where(eq(schema.companyBranches.id, o.branchId)) : [];
  const adres = (b.inspection_address ?? "").trim() || br?.address || c?.address || "";
  if (!adres) return Response.json({ success: false, message: "Muayene adresi zorunludur.", errors: { inspection_address: ["Muayene adresi zorunludur."] } }, { status: 422 });
  const kalemler = await db.select().from(schema.offerItems).where(eq(schema.offerItems.offerId, o.id)).orderBy(asc(schema.offerItems.sort));
  const wo = await createWorkOrder(u.tenantId, u.id, {
    companyId: o.companyId, branchId: o.branchId, contactUserId: o.contactUserId, offerId: o.id, inspectionAddress: adres,
    openedOn: localDate(), startAt: new Date(`${gun}T08:00:00+03:00`), endAt: new Date(`${gun}T18:00:00+03:00`), notes: (b.notes ?? "").trim() || null,
    staff: personel.map((p) => ({ userId: Number(p.user_id), contractNo: p.contract_id ? String(p.contract_id) : null })),
    items: kalemler.filter((i) => i.productId).map((i) => ({ productId: i.productId!, name: i.name, isAccredited: i.isAccredited, periodMonths: i.periodMonths, quantity: i.quantity, extraPoints: i.extraPoints, unitPrice: Number(i.unitPrice) })),
  });
  await audit({ tenantId: u.tenantId, entityType: "work_order", entityId: wo.id, action: "created", actorUserId: u.id, meta: { no: wo.no, fromOffer: o.no } });
  await audit({ tenantId: u.tenantId, entityType: "offer", entityId: o.id, action: "work_order_created", actorUserId: u.id, meta: { workOrderId: wo.id, no: wo.no } });
  return Response.json({ success: true, message: "İş emri oluşturuldu.", data: { id: wo.id, work_order_number: wo.no } }, { status: 201 });
}
