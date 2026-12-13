"use server";

import { and, asc, eq, ilike, isNull, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";

/** Saha görev formu arama kutuları (orijinal: /api/companies, /officials, /helpers/personnel, /api/products) */
export async function fsSearch(kind: "company" | "personnel" | "product", q: string) {
  const user = await requirePerm("field_surveys.view", "field_surveys.create");
  const like = `%${q.trim().slice(0, 100)}%`;
  if (kind === "company") {
    const c = schema.companies;
    return (await db.select({ id: c.id, name: c.name, trade: c.tradeTitle, city: c.city, address: c.address, phone: c.phone, taxOffice: c.taxOffice, taxNumber: c.taxNumber })
      .from(c).where(and(eq(c.tenantId, user.tenantId), isNull(c.deletedAt), eq(c.isActive, true), or(ilike(c.name, like), ilike(c.tradeTitle, like)))).orderBy(asc(c.name)).limit(10))
      .map((x) => ({ id: x.id, name: x.name || x.trade || "", sub: x.city, tax: [x.taxOffice, x.taxNumber].filter(Boolean).join(" / "), address: x.address, phone: x.phone ?? "" }));
  }
  if (kind === "personnel") {
    const u = schema.users;
    return (await db.select({ id: u.id, name: u.name }).from(u).where(and(eq(u.tenantId, user.tenantId), eq(u.kind, "staff"), eq(u.isActive, true), ilike(u.name, like))).orderBy(asc(u.name)).limit(10))
      .map((x) => ({ id: x.id, name: x.name }));
  }
  const p = schema.products;
  return (await db.select({ id: p.id, name: p.serviceName }).from(p).where(and(eq(p.tenantId, user.tenantId), ilike(p.serviceName, like))).orderBy(asc(p.serviceName)).limit(10))
    .map((x) => ({ id: x.id, name: x.name }));
}

export async function fsOfficials(companyId: number) {
  const user = await requirePerm("field_surveys.view", "field_surveys.create");
  const u = schema.users;
  return (await db.select({ name: u.name }).from(u).where(and(eq(u.tenantId, user.tenantId), eq(u.kind, "company"), eq(u.companyId, companyId), eq(u.isActive, true))).orderBy(asc(u.id))).map((x) => x.name);
}
