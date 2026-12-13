import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { companyOptions } from "@/lib/queries";

/** Teklif formunun ihtiyaç duyduğu listeler */
export async function offerFormData(T: number) {
  const [companies, products, templates, deps] = await Promise.all([
    companyOptions(T),
    db.select().from(schema.products).where(and(eq(schema.products.tenantId, T), eq(schema.products.isActive, true), isNull(schema.products.deletedAt))).orderBy(asc(schema.products.serviceName)),
    db.select({ value: schema.offerTemplates.id, label: schema.offerTemplates.name }).from(schema.offerTemplates)
      .where(and(eq(schema.offerTemplates.tenantId, T), isNull(schema.offerTemplates.deletedAt))).orderBy(asc(schema.offerTemplates.id)),
    db.select({ id: schema.departments.id, name: schema.departments.name }).from(schema.departments).where(eq(schema.departments.tenantId, T)),
  ]);
  const dep = new Map(deps.map((d) => [d.id, d.name]));
  return {
    companies, templates, defaultTemplate: templates[0]?.value,
    products: products.map((p) => ({
      id: p.id, name: p.serviceName, price: Number(p.price), extraPointPrice: Number(p.extraPointPrice ?? 0), taxRate: Number(p.taxRate),
      isAccredited: p.isAccredited, controlPeriodMonths: p.controlPeriodMonths, hasMultiplePoints: p.hasMultiplePoints,
      code: p.serviceCode, department: dep.get(p.departmentId) ?? null,
    })),
  };
}
