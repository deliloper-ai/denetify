import "server-only";
import { and, asc, count, eq, ilike, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";

/** Orijinal GET /api/companies?start=&length=&name=&city=&district=&users_count=&status= (DataTables yanıtı) */
export type CompanyRow = { id: number; name: string; trade_name: string | null; email: string | null; phone: string | null; city: string; district: string; is_active: boolean; users_count: number; logo: null };

export async function companiesPage(tenantId: number, sp: URLSearchParams) {
  const c = schema.companies;
  const users = sql<number>`(select count(*)::int from users u where u.company_id = "companies"."id" and u.deleted_at is null)`;
  const f = (k: string) => (sp.get(k) ?? "").trim();
  const start = Math.max(0, Number(f("start")) || 0), length = Math.min(100, Math.max(1, Number(f("length")) || 25));
  const base = and(eq(c.tenantId, tenantId), isNull(c.deletedAt));
  const where = and(base,
    f("name") ? ilike(c.name, `%${f("name")}%`) : undefined,
    f("city") ? ilike(c.city, `%${f("city")}%`) : undefined,
    f("district") ? ilike(c.district, `%${f("district")}%`) : undefined,
    /^\d+$/.test(f("users_count")) ? sql`${users} = ${Number(f("users_count"))}` : undefined,
    f("status") === "1" ? eq(c.isActive, true) : f("status") === "0" ? eq(c.isActive, false) : undefined);
  const [rows, [{ total }], [{ filtered }]] = await Promise.all([
    db.select({ id: c.id, name: c.name, trade: c.tradeTitle, email: c.email, phone: c.phone, city: c.city, district: c.district, active: c.isActive, users })
      .from(c).where(where).orderBy(asc(c.name)).limit(length).offset(start),
    db.select({ total: count() }).from(c).where(base),
    db.select({ filtered: count() }).from(c).where(where),
  ]);
  const data: CompanyRow[] = rows.map((r) => ({ id: r.id, name: r.name, trade_name: r.trade, email: r.email, phone: r.phone, city: r.city, district: r.district, is_active: r.active, users_count: r.users, logo: null }));
  return { status: "success", message: "Firmalar listelendi.", data: { data, recordsTotal: total, recordsFiltered: filtered, draw: Number(f("draw")) || 1 } };
}
