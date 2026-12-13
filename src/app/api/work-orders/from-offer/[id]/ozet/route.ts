import { and, asc, desc, eq, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { teklifBul, yok } from "@/lib/teklif-api";

/** Orijinal GET /api/work-orders/from-offer/{id}/ozet: hızlı iş emri kipinin teklif özeti */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { u, r } = await apiUser("work_orders.create");
  if (r) return r;
  const o = await teklifBul(u, Number((await ctx.params).id));
  if (!o) return yok();
  const [[c], br, yetkili, kalemler, [aktif]] = await Promise.all([
    db.select({ id: schema.companies.id, name: schema.companies.name, address: schema.companies.address }).from(schema.companies).where(eq(schema.companies.id, o.companyId)),
    o.branchId ? db.select({ id: schema.companyBranches.id, name: schema.companyBranches.name, address: schema.companyBranches.address }).from(schema.companyBranches).where(eq(schema.companyBranches.id, o.branchId)) : Promise.resolve([]),
    o.contactUserId ? db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, o.contactUserId)) : Promise.resolve([]),
    db.select({ name: schema.offerItems.name, product_id: schema.offerItems.productId, department_id: schema.products.departmentId, quantity: schema.offerItems.quantity })
      .from(schema.offerItems).leftJoin(schema.products, eq(schema.products.id, schema.offerItems.productId)).where(eq(schema.offerItems.offerId, o.id)).orderBy(asc(schema.offerItems.sort)),
    db.select({ id: schema.workOrders.id, work_order_number: schema.workOrders.no }).from(schema.workOrders)
      .where(and(eq(schema.workOrders.offerId, o.id), isNull(schema.workOrders.deletedAt), ne(schema.workOrders.status, "cancelled"))).orderBy(desc(schema.workOrders.id)).limit(1),
  ]);
  const sube = br[0] ?? null;
  return Response.json({ success: true, data: {
    id: o.id, offer_number: o.no, company: { id: c.id, name: c.name }, branch: sube ? { id: sube.id, name: sube.name } : null, official: yetkili[0]?.name ?? null,
    varsayilan_adres: sube?.address || c.address || "", kalemler: kalemler.map((k) => ({ ...k, department_id: null })),
    rapor_sayisi: kalemler.filter((k) => k.product_id).reduce((t, k) => t + k.quantity, 0), aktif_is_emri: aktif ?? null,
  } });
}
