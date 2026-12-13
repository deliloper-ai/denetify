import { and, count, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { dt, teklifBul, trGunSaat, yok } from "@/lib/teklif-api";

/* rapor durumu → orijinal approval_status */
const ONAY: Record<string, string> = { pending: "draft", filling: "draft", inspector_pending: "pending_inspector", approver_pending: "pending_approver", completed: "approved", rejected: "rejected" };
const SONUC = ["pending", "suitable", "unsuitable", "conditional"] as const;

/** Orijinal GET /api/offers/{id}/reports (DataTables + result süzgeci) */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { u, r } = await apiUser("offers.view", "offers.view_own");
  if (r) return r;
  const o = await teklifBul(u, Number((await ctx.params).id));
  if (!o) return yok();
  const { q, start, length, ara, draw } = dt(req);
  const R = schema.reports, W = schema.workOrders, I = schema.workOrderItems, P = schema.products, atanan = alias(schema.users, "atanan");
  const sonuc = SONUC.find((s) => s === q.get("result"));
  const temel = and(eq(W.offerId, o.id), isNull(W.deletedAt), isNull(R.deletedAt));
  const kosul = and(temel, sonuc ? eq(R.result, sonuc) : undefined,
    ara ? or(ilike(R.no, `%${ara}%`), ilike(I.name, `%${ara}%`), ilike(P.serviceName, `%${ara}%`), ilike(W.no, `%${ara}%`)) : undefined);
  const govde = () => db.select({ n: count() }).from(R).innerJoin(W, eq(W.id, R.workOrderId)).leftJoin(I, eq(I.id, R.workOrderItemId)).innerJoin(P, eq(P.id, R.productId));
  const [[t], [f], rows] = await Promise.all([
    govde().where(temel), govde().where(kosul),
    db.select({ r: R, wo: W.no, item: I.name, product: P.serviceName, company: schema.companies.name, atanan: atanan.name })
      .from(R).innerJoin(W, eq(W.id, R.workOrderId)).leftJoin(I, eq(I.id, R.workOrderItemId)).innerJoin(P, eq(P.id, R.productId))
      .innerJoin(schema.companies, eq(schema.companies.id, R.companyId)).leftJoin(atanan, eq(atanan.id, R.assignedUserId))
      .where(kosul).orderBy(desc(R.id)).limit(length).offset(start),
  ]);
  return Response.json({ success: true, draw, recordsTotal: t.n, recordsFiltered: f.n, data: rows.map((x) => ({
    id: x.r.id, report_number: x.r.no, name: x.item ?? x.product, product_name: x.product, work_order_id: x.r.workOrderId, work_order_number: x.wo,
    company_name: x.company, result: x.r.result, approval_status: ONAY[x.r.status] ?? "draft", assigned_user: x.atanan, pdf_status: "ready", created_at: trGunSaat(x.r.createdAt),
  })) });
}
