import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { companyOptions } from "@/lib/queries";

export async function woFormData(T: number) {
  const U = schema.users;
  const [companies, staffRows, deps, products, depts] = await Promise.all([
    companyOptions(T),
    db.select({ value: U.id, label: U.name, email: schema.userEmails.email }).from(U)
      .leftJoin(schema.userEmails, and(eq(schema.userEmails.userId, U.id), eq(schema.userEmails.isPrimary, true)))
      .where(and(eq(U.tenantId, T), eq(U.kind, "staff"), eq(U.isActive, true), isNull(U.deletedAt))).orderBy(asc(U.name)),
    db.select().from(schema.userDepartments),
    db.select().from(schema.products).where(and(eq(schema.products.tenantId, T), eq(schema.products.isActive, true), isNull(schema.products.deletedAt))).orderBy(asc(schema.products.serviceName)),
    db.select({ id: schema.departments.id, name: schema.departments.name }).from(schema.departments).where(eq(schema.departments.tenantId, T)),
  ]);
  const dn = new Map(depts.map((d) => [d.id, d.name]));
  return {
    companies,
    staff: staffRows.map((s) => ({ ...s, departments: deps.filter((d) => d.userId === s.value).map((d) => d.departmentId) })),
    products: products.map((p) => ({ id: p.id, name: p.serviceName, serviceCode: p.serviceCode, extraPointPrice: Number(p.extraPointPrice ?? 0), price: Number(p.price), isAccredited: p.isAccredited, controlPeriodMonths: p.controlPeriodMonths,
      hasMultiplePoints: p.hasMultiplePoints, departmentId: p.departmentId, department: dn.get(p.departmentId) ?? "" })),
  };
}

/** Date → datetime-local değeri (İstanbul saatiyle) */
export const toLocalInput = (d: Date) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d).replace(" ", "T");
