import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { localDate } from "@/lib/utils";

export type PermGroup = { key: string; name: string; perms: { key: string; name: string }[] };

export async function permissionGroups(scope?: "staff" | "company"): Promise<PermGroup[]> {
  const all = await db.select().from(schema.permissions).orderBy(asc(schema.permissions.sort));
  const groups = new Map<string, PermGroup>();
  for (const p of all) {
    // firma rolünde yalnız portalla ilgili grupları göstermek gereksiz kısıt olur; tümü gösterilir
    if (!groups.has(p.groupKey)) groups.set(p.groupKey, { key: p.groupKey, name: p.groupName, perms: [] });
    groups.get(p.groupKey)!.perms.push({ key: p.key, name: p.name });
  }
  void scope;
  return [...groups.values()];
}

export async function rolePermissionKeys(roleId: number | null) {
  if (!roleId) return [];
  const r = await db.select({ k: schema.rolePermissions.permissionKey }).from(schema.rolePermissions).where(eq(schema.rolePermissions.roleId, roleId));
  return r.map((x) => x.k);
}

export async function userOverrides(userId: number) {
  const r = await db.select().from(schema.userPermissions).where(eq(schema.userPermissions.userId, userId));
  return r.map((x) => ({ key: x.permissionKey, type: x.type, expiresAt: x.expiresAt ? localDate(x.expiresAt) : null }));
}

/** Orijinal izin sayfası verisi: rol / bireysel / etkin (süresi geçmiş bireyseller etkin sayılmaz) */
export async function userPermPageData(userId: number, roleId: number | null) {
  const all = await db.select().from(schema.permissions);
  const by = new Map(all.map((p) => [p.key, p]));
  const item = (k: string) => { const p = by.get(k)!; return { name: p.name, slug: p.key, category: p.groupKey, category_name: p.groupName }; };
  const roleKeys = (await rolePermissionKeys(roleId)).filter((k) => by.has(k)).sort();
  const ind = await db.select().from(schema.userPermissions).where(eq(schema.userPermissions.userId, userId)).orderBy(asc(schema.userPermissions.id));
  const now = Date.now();
  const eff = new Set(roleKeys);
  ind.filter((r) => !r.expiresAt || r.expiresAt.getTime() > now).forEach((r) => (r.type === "grant" ? eff.add(r.permissionKey) : eff.delete(r.permissionKey)));
  return {
    role: roleKeys.map(item),
    individual: ind.filter((r) => by.has(r.permissionKey)).map((r) => ({ id: r.id, granted: r.type === "grant", expires_at: r.expiresAt ? r.expiresAt.toISOString() : null, name: by.get(r.permissionKey)!.name, slug: r.permissionKey })),
    effective: [...eff].filter((k) => by.has(k)).sort().map(item),
  };
}
