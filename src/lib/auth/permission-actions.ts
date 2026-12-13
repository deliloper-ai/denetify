"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { ALL_PERMISSIONS } from "@/lib/auth/permission-catalog";
import { PERMISSION_IDS } from "@/lib/auth/permission-ids";
import type { ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";

const VALID = new Set(ALL_PERMISSIONS.map((p) => p.key));

/** Kullanıcıya özel izinleri (grant/revoke + bitiş tarihi) topluca kaydeder */
export async function saveUserPermissions(userId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const [target] = await db.select({ kind: schema.users.kind, tenantId: schema.users.tenantId }).from(schema.users).where(eq(schema.users.id, userId));
  if (!target) return { error: "Kullanıcı bulunamadı." };
  const user = await requirePerm(target.kind === "company" ? "companies_users.permissions" : "users.manage_permissions");
  if (target.tenantId !== user.tenantId) return { error: "Kullanıcı bulunamadı." };
  if (userId === user.id) return { error: "Kendi izinlerinizi değiştiremezsiniz." };

  const rows: { userId: number; permissionKey: string; type: "grant" | "revoke"; expiresAt: Date | null; createdBy: number }[] = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("o:") || (v !== "grant" && v !== "revoke")) continue;
    const key = k.slice(2);
    if (!VALID.has(key)) continue;
    const exp = fd.get(`e:${key}`);
    rows.push({ userId, permissionKey: key, type: v, expiresAt: exp ? new Date(`${exp}T23:59:59`) : null, createdBy: user.id });
  }
  await db.transaction(async (tx) => {
    await tx.delete(schema.userPermissions).where(eq(schema.userPermissions.userId, userId));
    if (rows.length) await tx.insert(schema.userPermissions).values(rows);
  });
  // değişen izinler hemen etkili olsun: oturumlar her istekte izinleri yeniden okur
  await audit({
    tenantId: user.tenantId, entityType: target.kind === "company" ? "company_user" : "user", entityId: userId,
    action: "permissions_updated", actorUserId: user.id,
    after: rows.map((r) => `${r.type === "grant" ? "+" : "−"}${r.permissionKey}${r.expiresAt ? ` (${r.expiresAt.toISOString().slice(0, 10)})` : ""}`),
  });
  revalidatePath("/", "layout");
  return { ok: true, message: `${rows.length} özel izin kaydedildi.` };
}

/** Rol izinlerini kaydeder */
export async function saveRolePermissions(roleId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm("roles.assign_permissions");
  const [role] = await db.select().from(schema.roles).where(and(eq(schema.roles.id, roleId), eq(schema.roles.tenantId, user.tenantId)));
  if (!role) return { error: "Rol bulunamadı." };
  if (role.id === user.roleId && !fd.getAll("perm").includes("roles.assign_permissions"))
    return { error: "Kendi rolünüzden rol izni yönetimini kaldıramazsınız." };
  const keys = [...new Set(fd.getAll("perm").map(String))].filter((k) => VALID.has(k));
  await db.transaction(async (tx) => {
    await tx.delete(schema.rolePermissions).where(eq(schema.rolePermissions.roleId, roleId));
    if (keys.length) await tx.insert(schema.rolePermissions).values(keys.map((k) => ({ roleId, permissionKey: k })));
  });
  await audit({ tenantId: user.tenantId, entityType: "role", entityId: roleId, action: "permissions_updated", actorUserId: user.id, after: { count: keys.length } });
  revalidatePath("/", "layout");
  return { ok: true, message: `${keys.length} izin kaydedildi.` };
}

/* ---- Orijinal /admin/{companies-users|users}/{id}/permissions sayfası (tekil ekle/kaldır) ---- */

async function hedefKullanici(userId: number) {
  const [target] = await db.select({ kind: schema.users.kind, tenantId: schema.users.tenantId }).from(schema.users).where(eq(schema.users.id, userId));
  if (!target) return null;
  const user = await requirePerm(target.kind === "company" ? "companies_users.permissions" : "users.manage_permissions");
  if (target.tenantId !== user.tenantId) return null;
  return { user, target };
}

export type PermHit = { id: string; name: string; slug: string; category: string; category_name: string };

/** Orijinal GET /api/permissions/search — sayfa başına 20, kategori + ada göre */
export async function searchPermissions(search: string, page: number): Promise<{ data: PermHit[]; has_more: boolean }> {
  await requirePerm("companies_users.permissions", "users.manage_permissions");
  const q = search.trim().toLocaleLowerCase("tr");
  const all = (await db.select().from(schema.permissions))
    .filter((p) => !q || p.name.toLocaleLowerCase("tr").includes(q) || p.key.toLowerCase().includes(q))
    .sort((a, b) => a.groupKey.localeCompare(b.groupKey) || a.name.localeCompare(b.name, "tr"));
  const start = (Math.max(1, page) - 1) * 20;
  return { data: all.slice(start, start + 20).map((p) => ({ id: p.key, name: p.name, slug: p.key, category: p.groupKey, category_name: p.groupName })), has_more: start + 20 < all.length };
}

/** Orijinal POST /api/users/{id}/permissions */
export async function addUserPermission(userId: number, key: string, granted: boolean, expiresAt: string | null): Promise<{ success: boolean; message?: string }> {
  const h = await hedefKullanici(userId);
  if (!h) return { success: false, message: "Kullanıcı bulunamadı." };
  if (!VALID.has(key)) return { success: false, message: "Seçilen izin geçersiz." };
  const exp = expiresAt ? new Date(expiresAt) : null;
  if (exp && Number.isNaN(exp.getTime())) return { success: false, message: "Son kullanma tarihi geçersiz." };
  await db.transaction(async (tx) => {
    await tx.delete(schema.userPermissions).where(and(eq(schema.userPermissions.userId, userId), eq(schema.userPermissions.permissionKey, key)));
    await tx.insert(schema.userPermissions).values({ userId, permissionKey: key, type: granted ? "grant" : "revoke", expiresAt: exp, createdBy: h.user.id });
  });
  await audit({ tenantId: h.user.tenantId, entityType: h.target.kind === "company" ? "company_user" : "user", entityId: userId, action: "permissions_updated", actorUserId: h.user.id, after: { [granted ? "grant" : "revoke"]: key, expires_at: exp?.toISOString() ?? null } });
  revalidatePath("/", "layout");
  return { success: true, message: "İzin başarıyla eklendi!" };
}

/** Orijinal DELETE /api/users/{id}/permissions/individual/{upId} */
export async function removeUserPermission(userId: number, upId: number): Promise<{ success: boolean; message?: string }> {
  const h = await hedefKullanici(userId);
  if (!h) return { success: false, message: "Kullanıcı bulunamadı." };
  const [row] = await db.delete(schema.userPermissions).where(and(eq(schema.userPermissions.id, upId), eq(schema.userPermissions.userId, userId))).returning();
  if (!row) return { success: false, message: "İzin bulunamadı." };
  await audit({ tenantId: h.user.tenantId, entityType: h.target.kind === "company" ? "company_user" : "user", entityId: userId, action: "permissions_updated", actorUserId: h.user.id, before: { [row.type]: row.permissionKey } });
  revalidatePath("/", "layout");
  return { success: true, message: "İzin başarıyla kaldırıldı!" };
}

/** Orijinal GET /api/permissions?per_page=500 (Toplu Yetki Düzenleme ızgarası).
 *  Orijinal uç per_page'i tanımaz (DataTables "length" bekler) ve varsayılan 25 kaydı kimlik sırasıyla döner; ızgara bu yüzden ilk 25 yetkiyi gösterir. */
export async function allPermissionsForBulk(): Promise<{ slug: string; name: string; category: string; category_name: string }[]> {
  await requirePerm("users.manage_permissions");
  const sira = (k: string) => PERMISSION_IDS[k] ?? 100000;
  return (await db.select().from(schema.permissions)).sort((a, b) => sira(a.key) - sira(b.key) || a.key.localeCompare(b.key)).slice(0, 25)
    .map((p) => ({ slug: p.key, name: p.name, category: p.groupKey, category_name: p.groupName }));
}

/** Orijinal PUT /api/users/{id}/permissions {permissions:[{slug, granted}]} — en fazla 100 */
export async function bulkUpsertUserPermissions(userId: number, list: { slug: string; granted: boolean }[]): Promise<{ success: boolean; message?: string }> {
  const h = await hedefKullanici(userId);
  if (!h) return { success: false, message: "Kullanıcı bulunamadı." };
  if (!Array.isArray(list) || list.length === 0) return { success: false, message: "Değişiklik yok." };
  if (list.length > 100) return { success: false, message: "Tek seferde en fazla 100 yetki değiştirilebilir." };
  const bad = list.find((x) => !VALID.has(x.slug));
  if (bad) return { success: false, message: `Geçersiz yetki: ${bad.slug}` };
  await db.transaction(async (tx) => {
    for (const x of list) {
      await tx.delete(schema.userPermissions).where(and(eq(schema.userPermissions.userId, userId), eq(schema.userPermissions.permissionKey, x.slug)));
      await tx.insert(schema.userPermissions).values({ userId, permissionKey: x.slug, type: x.granted ? "grant" : "revoke", createdBy: h.user.id });
    }
  });
  await audit({ tenantId: h.user.tenantId, entityType: h.target.kind === "company" ? "company_user" : "user", entityId: userId, action: "permissions_updated", actorUserId: h.user.id,
    after: { grant: list.filter((x) => x.granted).map((x) => x.slug), revoke: list.filter((x) => !x.granted).map((x) => x.slug) } });
  revalidatePath("/", "layout");
  return { success: true, message: "Yetkiler güncellendi." };
}
