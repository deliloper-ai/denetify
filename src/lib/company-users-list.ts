import "server-only";
import { and, asc, count, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";

export type CuRow = { id: number; name: string; email: string | null; avatar: string | null; is_active: boolean; role: string | null; company: { id: number; name: string } | null };
export type CuPage = { data: CuRow[]; recordsTotal: number; recordsFiltered: number };

/** Orijinal GET /api/users?is_staff=0 (DataTables biçimi): firma yetkilileri */
export async function companyUsersPage(tenantId: number, p: { start: number; length: number; search?: string; isActive?: string }): Promise<CuPage> {
  const u = schema.users, e = schema.userEmails;
  const base = and(eq(u.tenantId, tenantId), eq(u.kind, "company"), isNull(u.deletedAt));
  const q = (p.search ?? "").trim();
  const where = and(base,
    q ? or(ilike(u.name, `%${q}%`), ilike(e.email, `%${q}%`), ilike(u.phone, `%${q}%`)) : undefined,
    p.isActive === "1" ? eq(u.isActive, true) : p.isActive === "0" ? eq(u.isActive, false) : undefined);
  const [[{ n: total }], [{ n: filtered }], rows] = await Promise.all([
    db.select({ n: count() }).from(u).where(base),
    db.select({ n: count() }).from(u).leftJoin(e, and(eq(e.userId, u.id), eq(e.isPrimary, true))).where(where),
    db.select({ id: u.id, name: u.name, email: e.email, is_active: u.isActive, role: schema.roles.name, cid: schema.companies.id, cname: schema.companies.name })
      .from(u).leftJoin(e, and(eq(e.userId, u.id), eq(e.isPrimary, true)))
      .leftJoin(schema.roles, eq(schema.roles.id, u.roleId))
      .leftJoin(schema.companies, eq(schema.companies.id, u.companyId))
      .where(where).orderBy(sql`${u.createdAt} desc`, asc(u.id)).limit(Math.min(100, Math.max(1, p.length))).offset(Math.max(0, p.start)),
  ]);
  return {
    data: rows.map((r) => ({ id: r.id, name: r.name, email: r.email, avatar: null, is_active: r.is_active, role: r.role, company: r.cid ? { id: r.cid, name: r.cname! } : null })),
    recordsTotal: total, recordsFiltered: filtered,
  };
}
