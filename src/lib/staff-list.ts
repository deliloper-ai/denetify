import "server-only";
import { and, asc, count, eq, ilike, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";

export type StRow = { id: number; name: string; email: string | null; avatar: string | null; role: string | null; role_id: number | null; is_active: boolean };
export type StPage = { data: StRow[]; recordsTotal: number; recordsFiltered: number };
export type StFilter = { start: number; length: number; search?: string; roleId?: string; isActive?: string; emailVerified?: string };

/** Orijinal GET /api/users?is_staff=1 (DataTables biçimi): personeller */
export async function staffPage(tenantId: number, p: StFilter): Promise<StPage> {
  const u = schema.users, e = schema.userEmails;
  const base = and(eq(u.tenantId, tenantId), eq(u.kind, "staff"), isNull(u.deletedAt));
  const q = (p.search ?? "").trim();
  const where = and(base,
    q ? or(ilike(u.name, `%${q}%`), ilike(e.email, `%${q}%`), ilike(u.phone, `%${q}%`)) : undefined,
    p.roleId && /^\d+$/.test(p.roleId) ? eq(u.roleId, Number(p.roleId)) : undefined,
    p.isActive === "1" ? eq(u.isActive, true) : p.isActive === "0" ? eq(u.isActive, false) : undefined,
    p.emailVerified === "1" ? isNotNull(e.verifiedAt) : p.emailVerified === "0" ? isNull(e.verifiedAt) : undefined);
  const [[{ n: total }], [{ n: filtered }], rows] = await Promise.all([
    db.select({ n: count() }).from(u).where(base),
    db.select({ n: count() }).from(u).leftJoin(e, and(eq(e.userId, u.id), eq(e.isPrimary, true))).where(where),
    db.select({ id: u.id, name: u.name, email: e.email, avatar: u.avatarPath, role: schema.roles.name, role_id: u.roleId, is_active: u.isActive })
      .from(u).leftJoin(e, and(eq(e.userId, u.id), eq(e.isPrimary, true))).leftJoin(schema.roles, eq(schema.roles.id, u.roleId))
      .where(where).orderBy(sql`${u.createdAt} desc`, asc(u.id)).limit(Math.min(100, Math.max(1, p.length))).offset(Math.max(0, p.start)),
  ]);
  return {
    data: rows.map((r) => ({ ...r, avatar: r.avatar ? `/files/${r.avatar}?inline=1` : null })),
    recordsTotal: total, recordsFiltered: filtered,
  };
}
