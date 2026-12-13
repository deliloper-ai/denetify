import "server-only";
import { and, asc, count, eq, ilike, inArray, isNull, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";
import { audit } from "@/lib/audit";

export type DeptPerson = { id: number; name: string; avatar: string | null } | null;
export type DeptRow = { id: number; name: string; code: string | null; description: string | null; is_active: boolean; manager: DeptPerson; backup_manager: DeptPerson };
export type DeptFilters = { name?: string; code?: string; manager_name?: string; backup_manager_name?: string; is_active?: string };
export type DeptPage = { data: DeptRow[]; recordsFiltered: number };
export type DeptInput = { name: string; code: string | null; description: string | null; manager_id: number | null; backup_manager_id: number | null; is_active: boolean };
type Res = { status: "success" | "error"; message: string; requires_confirmation?: boolean };

const avatarUrl = (k: string | null) => (k ? `/files/${k}?inline=1` : null);

/** Orijinal GET /api/departments (start, length, name, code, manager_name, backup_manager_name, is_active) */
export async function deptPage(T: number, start: number, length: number, f: DeptFilters): Promise<DeptPage> {
  const d = schema.departments, m = alias(schema.users, "m"), b = alias(schema.users, "b");
  const w: SQL[] = [eq(d.tenantId, T), isNull(d.deletedAt)];
  if (f.name) w.push(ilike(d.name, `%${f.name}%`));
  if (f.code) w.push(ilike(d.code, `%${f.code}%`));
  if (f.manager_name) w.push(ilike(m.name, `%${f.manager_name}%`));
  if (f.backup_manager_name) w.push(ilike(b.name, `%${f.backup_manager_name}%`));
  if (f.is_active === "1" || f.is_active === "0") w.push(eq(d.isActive, f.is_active === "1"));
  const where = and(...w);
  const [{ n }] = await db.select({ n: count() }).from(d).leftJoin(m, eq(m.id, d.managerId)).leftJoin(b, eq(b.id, d.deputyId)).where(where);
  const rows = await db.select({ d, mName: m.name, mAv: m.avatarPath, bName: b.name, bAv: b.avatarPath }).from(d)
    .leftJoin(m, eq(m.id, d.managerId)).leftJoin(b, eq(b.id, d.deputyId)).where(where)
    .orderBy(asc(d.name)).limit(Math.min(100, Math.max(1, length))).offset(Math.max(0, start));
  return {
    recordsFiltered: n,
    data: rows.map(({ d: r, mName, mAv, bName, bAv }) => ({
      id: r.id, name: r.name, code: r.code, description: r.description, is_active: r.isActive,
      manager: r.managerId && mName ? { id: r.managerId, name: mName, avatar: avatarUrl(mAv) } : null,
      backup_manager: r.deputyId && bName ? { id: r.deputyId, name: bName, avatar: avatarUrl(bAv) } : null,
    })),
  };
}

export async function deptGet(T: number, id: number) {
  const d = schema.departments, m = alias(schema.users, "m"), b = alias(schema.users, "b");
  const [r] = await db.select({ d, mName: m.name, mEmail: schema.userEmails.email, bName: b.name }).from(d)
    .leftJoin(m, eq(m.id, d.managerId)).leftJoin(b, eq(b.id, d.deputyId))
    .leftJoin(schema.userEmails, and(eq(schema.userEmails.userId, m.id), eq(schema.userEmails.isPrimary, true)))
    .where(and(eq(d.id, id), eq(d.tenantId, T), isNull(d.deletedAt)));
  return r ?? null;
}

/** Orijinal GET /api/departments/users?is_staff=1 — sorumlu seçimi (ad + e-posta) */
export async function deptUserChoices(T: number, q: string, n: number) {
  const u = schema.users, e = schema.userEmails;
  return db.select({ id: u.id, name: u.name, email: e.email }).from(u)
    .leftJoin(e, and(eq(e.userId, u.id), eq(e.isPrimary, true)))
    .where(and(eq(u.tenantId, T), eq(u.kind, "staff"), isNull(u.deletedAt), eq(u.isActive, true), q ? ilike(u.name, `%${q}%`) : undefined))
    .orderBy(asc(u.name)).limit(Math.min(50, Math.max(1, n)));
}

async function gecerliPersonel(T: number, ids: number[]) {
  if (!ids.length) return true;
  const r = await db.select({ id: schema.users.id }).from(schema.users)
    .where(and(eq(schema.users.tenantId, T), eq(schema.users.kind, "staff"), isNull(schema.users.deletedAt), inArray(schema.users.id, ids)));
  return r.length === new Set(ids).size;
}

/** Orijinal POST /api/departments, PUT /api/departments/{id} */
export async function deptSave(actor: { id: number; tenantId: number }, id: number | null, x: DeptInput): Promise<Res> {
  const T = actor.tenantId;
  const name = x.name.trim();
  if (!name) return { status: "error", message: "Departman adı zorunludur." };
  if (name.length > 255) return { status: "error", message: "Departman adı en fazla 255 karakter olabilir." };
  if (x.code && x.code.length > 32) return { status: "error", message: "Departman kodu en fazla 32 karakter olabilir." };
  if (!(await gecerliPersonel(T, [x.manager_id, x.backup_manager_id].filter((v): v is number => !!v))))
    return { status: "error", message: "Seçilen sorumlu geçersiz." };
  const data = { name, code: x.code || null, description: x.description || null, managerId: x.manager_id, deputyId: x.backup_manager_id, isActive: x.is_active };
  const d = schema.departments;
  if (id) {
    const [before] = await db.select().from(d).where(and(eq(d.id, id), eq(d.tenantId, T), isNull(d.deletedAt)));
    if (!before) return { status: "error", message: "Departman bulunamadı." };
    await db.update(d).set({ ...data, updatedAt: new Date() }).where(eq(d.id, id));
    await audit({ tenantId: T, entityType: "department", entityId: id, action: "updated", actorUserId: actor.id, after: data });
    return { status: "success", message: "Departman başarıyla güncellendi" };
  }
  const [r] = await db.insert(d).values({ ...data, tenantId: T }).returning({ id: d.id });
  await audit({ tenantId: T, entityType: "department", entityId: r.id, action: "created", actorUserId: actor.id, after: data });
  return { status: "success", message: "Departman başarıyla oluşturuldu" };
}

/** Orijinal DELETE /api/departments/{id}[?force=1] — personeli varsa onay ister */
export async function deptDelete(actor: { id: number; tenantId: number }, id: number, force: boolean): Promise<Res> {
  const T = actor.tenantId, d = schema.departments, ud = schema.userDepartments;
  const [dep] = await db.select({ id: d.id, name: d.name }).from(d).where(and(eq(d.id, id), eq(d.tenantId, T), isNull(d.deletedAt)));
  if (!dep) return { status: "error", message: "Departman bulunamadı." };
  const uyeler = await db.select({ userId: ud.userId, name: schema.users.name }).from(ud)
    .innerJoin(schema.users, and(eq(schema.users.id, ud.userId), isNull(schema.users.deletedAt))).where(eq(ud.departmentId, id));
  if (uyeler.length && !force)
    return { status: "error", requires_confirmation: true, message: `Bu departmana tanımlı ${uyeler.length} personel var. Departman silinirse bu personellerin departman ataması kaldırılacak. Yine de silmek istiyor musunuz?` };
  if (uyeler.length) {
    await db.delete(ud).where(eq(ud.departmentId, id));
    await audit({ tenantId: T, entityType: "department", entityId: id, action: "members.removed", actorUserId: actor.id, before: { departman: dep.name, personeller: uyeler.map((u) => u.name) } });
  }
  await db.update(d).set({ deletedAt: new Date() }).where(eq(d.id, id));
  await audit({ tenantId: T, entityType: "department", entityId: id, action: "deleted", actorUserId: actor.id });
  return { status: "success", message: "Departman başarıyla silindi" };
}
