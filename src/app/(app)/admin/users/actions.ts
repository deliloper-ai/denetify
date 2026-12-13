"use server";

import { and, eq, isNull } from "drizzle-orm";
import { staffPage, type StFilter } from "@/lib/staff-list";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { preparePassword, staffLimitReached } from "@/lib/users";

// ---- Orijinal Personel Yönetimi listesi (admin/users sayfa betiği) JSON eşdeğerleri ----

type J = { success: boolean; message?: string; errors?: Record<string, string[]>; data?: { is_active: boolean } };
const stWhere = (T: number, id: number) => and(eq(schema.users.id, id), eq(schema.users.tenantId, T), eq(schema.users.kind, "staff"), isNull(schema.users.deletedAt));

/** GET /api/users?is_staff=1 */
export async function listStaff(p: StFilter) {
  const user = await requirePerm("users.view");
  return staffPage(user.tenantId, p);
}

/** PATCH /api/users/{id}/toggle-status */
export async function toggleStaffStatus(id: number): Promise<J> {
  const user = await requirePerm("users.update");
  if (id === user.id) return { success: false, message: "Kendi hesabınızın durumunu değiştiremezsiniz." };
  const [u] = await db.select({ a: schema.users.isActive }).from(schema.users).where(stWhere(user.tenantId, id));
  if (!u) return { success: false, message: "Personel bulunamadı." };
  const yeni = !u.a;
  if (yeni && (await staffLimitReached(user.tenantId, user.tenant.userLimit))) return { success: false, message: "Paket personel limitine ulaşıldı." };
  await db.update(schema.users).set({ isActive: yeni, updatedAt: new Date() }).where(stWhere(user.tenantId, id));
  if (!yeni) await db.delete(schema.sessions).where(eq(schema.sessions.userId, id));
  await audit({ tenantId: user.tenantId, entityType: "user", entityId: id, action: "status_changed", actorUserId: user.id, before: { is_active: u.a }, after: { is_active: yeni } });
  revalidatePath("/admin/users");
  return { success: true, message: yeni ? "Personel aktifleştirildi." : "Personel pasifleştirildi.", data: { is_active: yeni } };
}

/** PUT /api/users/{id}/password */
export async function resetStaffPassword(id: number, password: string, confirmation: string): Promise<J> {
  const user = await requirePerm("users.reset_password");
  if (password !== confirmation) return { success: false, message: "Şifreler eşleşmiyor.", errors: { password: ["Şifreler eşleşmiyor."] } };
  const pw = await preparePassword(password);
  if (!pw?.hash) return { success: false, message: pw?.error ?? "Şifre sıfırlanamadı.", errors: { password: [pw?.error ?? "Şifre sıfırlanamadı."] } };
  const r = await db.update(schema.users).set({ passwordHash: pw.hash, updatedAt: new Date() }).where(stWhere(user.tenantId, id)).returning({ id: schema.users.id });
  if (!r.length) return { success: false, message: "Personel bulunamadı." };
  await audit({ tenantId: user.tenantId, entityType: "user", entityId: id, action: "password_changed", actorUserId: user.id });
  return { success: true, message: "Şifre güncellendi." };
}

/** POST /api/users/{id}/2fa/reset */
export async function resetStaff2fa(id: number): Promise<J> {
  const user = await requirePerm("users.reset_2fa");
  const r = await db.update(schema.users).set({ totpEnabled: false, totpSecret: null, updatedAt: new Date() }).where(stWhere(user.tenantId, id)).returning({ id: schema.users.id });
  if (!r.length) return { success: false, message: "Personel bulunamadı." };
  await audit({ tenantId: user.tenantId, entityType: "user", entityId: id, action: "2fa_reset", actorUserId: user.id });
  return { success: true, message: "2FA sıfırlandı." };
}

/** DELETE /api/users/{id} */
export async function deleteStaffJson(id: number): Promise<J> {
  const user = await requirePerm("users.delete");
  if (id === user.id) return { success: false, message: "Kendi hesabınızı silemezsiniz." };
  const r = await db.update(schema.users).set({ deletedAt: new Date(), isActive: false }).where(stWhere(user.tenantId, id)).returning({ id: schema.users.id });
  if (!r.length) return { success: false, message: "Silme işlemi başarısız" };
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, id));
  await audit({ tenantId: user.tenantId, entityType: "user", entityId: id, action: "deleted", actorUserId: user.id });
  revalidatePath("/admin/users");
  return { success: true };
}

/** Orijinal POST /api/users/create | /api/users/{id} (+ /role, /toggle-status) — personel formu */
export async function submitStaffUserForm(id: number | null, fd: FormData) {
  const user = await requirePerm(id ? "users.update" : "users.create");
  const { saveStaffUserForm } = await import("@/lib/user-form");
  if (id && fd.get("role_id") && !user.can("users.manage_roles")) fd.delete("role_id");
  const r = await saveStaffUserForm({ id: user.id, tenantId: user.tenantId, userLimit: user.tenant.userLimit, canSensitive: user.can("users.view_sensitive") }, id, fd);
  if (r.success) revalidatePath("/admin/users");
  return r;
}
/** Orijinal GET /api/departments?is_active=1 (TagMultiSelect) */
export async function staffDepartmentSearch(q: string, n: number) {
  const user = await requirePerm("users.view");
  const { departmentChoices } = await import("@/lib/user-form");
  return departmentChoices(user.tenantId, q, n);
}

/** Orijinal GET /api/leave-requests/balance?user_id= */
export async function staffLeaveBalance(id: number) {
  const user = await requirePerm("users.view");
  const { leaveBalance } = await import("@/lib/leave-balance");
  return { success: true as const, data: await leaveBalance(user.tenantId, id) };
}
/** Orijinal POST /api/leave-requests/balance/adjust */
export async function staffAdjustLeaveBalance(id: number, typeId: number, delta: number, note: string) {
  const user = await requirePerm("users.update");
  const { adjustLeaveBalance } = await import("@/lib/leave-balance");
  const r = await adjustLeaveBalance(user, id, typeId, delta, note);
  if (r.success) revalidatePath(`/admin/users/${id}`);
  return r;
}
/** Orijinal GET /api/users/{id}/audit?scope= (Personel İşlem Geçmişi) */
export async function staffAudit(id: number, scope: "all" | "actor" | "target", page: number) {
  const user = await requirePerm("users.audit");
  const { userAuditPage } = await import("@/lib/user-audit");
  return userAuditPage(user.tenantId, id, scope, page);
}
/** Orijinal POST /api/users/import (file, dry_run) */
export async function staffImport(fd: FormData) {
  const user = await requirePerm("users.import");
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, message: "Dosya alanı zorunludur." };
  if (!/\.(xlsx|csv)$/i.test(file.name)) return { success: false, message: "Dosya .xlsx veya .csv olmalıdır." };
  if (file.size > 5 * 1024 * 1024) return { success: false, message: "Dosya en fazla 5 MB olabilir." };
  const { importStaff } = await import("@/lib/staff-import");
  const r = await importStaff({ id: user.id, tenantId: user.tenantId, userLimit: user.tenant.userLimit, canSensitive: user.can("users.view_sensitive"), canDepartments: user.can("departments.view") }, file, fd.get("dry_run") === "1");
  if (r.success && !r.data?.dry_run) revalidatePath("/admin/users");
  return r;
}
