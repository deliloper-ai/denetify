import { and, count, desc, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { nit } from "@/lib/nitelik";
import { dt, teklifBul, trGun, trGunSaat, yok } from "@/lib/teklif-api";

/** Orijinal GET /api/offers/{id}/work-orders (DataTables) */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { u, r } = await apiUser("offers.view", "offers.view_own");
  if (r) return r;
  const o = await teklifBul(u, Number((await ctx.params).id));
  if (!o) return yok();
  const { start, length, ara, draw } = dt(req);
  const W = schema.workOrders, creator = alias(schema.users, "creator");
  const temel = and(eq(W.offerId, o.id), isNull(W.deletedAt));
  const kosul = and(temel, ara ? or(ilike(W.no, `%${ara}%`), ilike(W.inspectionAddress, `%${ara}%`)) : undefined);
  const [[t], [f], rows] = await Promise.all([
    db.select({ n: count() }).from(W).where(temel),
    db.select({ n: count() }).from(W).where(kosul),
    db.select({ w: W, company: schema.companies.name, branch: schema.companyBranches.name, creator: creator.name,
      reports: sql<number>`(select count(*)::int from reports r where r.work_order_id = ${nit(W.id)} and r.deleted_at is null)`,
      staff: sql<number>`(select count(*)::int from work_order_staff s where s.work_order_id = ${nit(W.id)})` })
      .from(W).innerJoin(schema.companies, eq(schema.companies.id, W.companyId)).leftJoin(schema.companyBranches, eq(schema.companyBranches.id, W.branchId))
      .leftJoin(creator, eq(creator.id, W.createdBy)).where(kosul).orderBy(desc(W.id)).limit(length).offset(start),
  ]);
  return Response.json({ success: true, draw, recordsTotal: t.n, recordsFiltered: f.n, data: rows.map((x) => ({
    id: x.w.id, work_order_number: x.w.no, company_name: x.company, branch_name: x.branch, inspection_address: x.w.inspectionAddress,
    work_order_date: trGun(x.w.openedOn), start_date: trGunSaat(x.w.startAt), end_date: trGunSaat(x.w.endAt), creator: x.creator ?? "-",
    reports_count: x.reports, personnel_count: x.staff, created_at: trGunSaat(x.w.createdAt),
  })) });
}
