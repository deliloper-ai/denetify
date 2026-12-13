import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";

export async function loadWoPrint(tenantId: number, id: number) {
  const W = schema.workOrders;
  const [row] = await db.select({ w: W, company: schema.companies, branch: schema.companyBranches.name, tenant: schema.tenants.name }).from(W)
    .innerJoin(schema.companies, eq(schema.companies.id, W.companyId)).leftJoin(schema.companyBranches, eq(schema.companyBranches.id, W.branchId))
    .innerJoin(schema.tenants, eq(schema.tenants.id, W.tenantId))
    .where(and(eq(W.id, id), eq(W.tenantId, tenantId), isNull(W.deletedAt)));
  if (!row) return null;
  const [items, staff, reports] = await Promise.all([
    db.select().from(schema.workOrderItems).where(eq(schema.workOrderItems.workOrderId, id)).orderBy(asc(schema.workOrderItems.sort)),
    db.select({ name: schema.users.name, contractNo: schema.workOrderStaff.contractNo }).from(schema.workOrderStaff).innerJoin(schema.users, eq(schema.users.id, schema.workOrderStaff.userId)).where(eq(schema.workOrderStaff.workOrderId, id)),
    db.select({ no: schema.reports.no, result: schema.reports.result, status: schema.reports.status, serial: schema.reports.equipmentSerial, location: schema.reports.equipmentLocation,
      next: schema.reports.nextInspectionDate, service: schema.products.serviceName }).from(schema.reports).innerJoin(schema.products, eq(schema.products.id, schema.reports.productId))
      .where(and(eq(schema.reports.workOrderId, id), isNull(schema.reports.deletedAt))).orderBy(asc(schema.reports.id)),
  ]);
  return { ...row, items, staff, reports };
}
