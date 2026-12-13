import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import { nit } from "@/lib/nitelik";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { REPORT_RESULT, REPORT_STATUS } from "@/lib/report-status";

/** Orijinal "Dışa Aktar": rapor listesini Excel uyumlu CSV olarak indirir */
export async function GET(req: Request) {
  const user = await requirePerm("reports.download", "reports.view");
  const view = new URL(req.url).searchParams.get("view") ?? "all";
  const r = schema.reports, a = alias(schema.users, "a");
  const scope = view === "my" ? or(eq(r.assignedUserId, user.id), and(isNull(r.assignedUserId), sql`exists (select 1 from work_order_staff s where s.work_order_id = ${nit(r.workOrderId)} and s.user_id = ${user.id})`))
    : view === "pending" ? or(and(eq(r.status, "approver_pending"), eq(r.approverUserId, user.id)), and(eq(r.status, "inspector_pending"), eq(r.assignedUserId, user.id)))
    : user.can("reports.view") ? undefined : eq(r.assignedUserId, user.id);
  const rows = await db.select({ r, company: schema.companies.name, product: schema.products.serviceName, wo: schema.workOrders.no, a: a.name }).from(r)
    .innerJoin(schema.companies, eq(schema.companies.id, r.companyId)).innerJoin(schema.products, eq(schema.products.id, r.productId))
    .innerJoin(schema.workOrders, eq(schema.workOrders.id, r.workOrderId)).leftJoin(a, eq(a.id, r.assignedUserId))
    .where(and(eq(r.tenantId, user.tenantId), isNull(r.deletedAt), isNull(r.cancelledAt), scope)).orderBy(desc(r.id));
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["Rapor No", "Oluşturma", "Ürün/Hizmet", "Seri No", "Yer", "İş Emri No", "Firma", "Atanan Kullanıcı", "Süreç Durumu", "Sonuç", "Rapor Tarihi", "Gelecek Muayene", "Gönderildi"];
  const body = rows.map(({ r: x, company, product, wo, a: an }) => [x.no, x.createdAt.toISOString().slice(0, 19).replace("T", " "), product, x.equipmentSerial, x.equipmentLocation, wo, company, an,
    REPORT_STATUS[x.status].label, REPORT_RESULT[x.result].label, x.reportDate, x.nextInspectionDate, x.sentAt ? "Evet" : "Hayır"].map(q).join(";"));
  const csv = "﻿" + [head.map(q).join(";"), ...body].join("\r\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="raporlar-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
