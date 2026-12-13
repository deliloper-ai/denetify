"use server";

import { flash } from "@/lib/flash";
import { and, eq, isNull } from "drizzle-orm";
import { companyUsersPage } from "@/lib/company-users-list";
import { companyChoices, referrerChoices, saveCompanyUserForm } from "@/lib/user-form";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { startImpersonation } from "@/lib/auth/impersonation";
import { audit } from "@/lib/audit";
import { preparePassword } from "@/lib/users";

export async function impersonateCompanyUser(id: number) {
  const user = await requirePerm("companies_users.impersonate");
  const [target] = await db.select().from(schema.users)
    .where(and(eq(schema.users.id, id), eq(schema.users.tenantId, user.tenantId), eq(schema.users.kind, "company")));
  if (!target || !target.isActive) return;
  await audit({ tenantId: user.tenantId, entityType: "company_user", entityId: id, action: "impersonated", actorUserId: user.id });
  await startImpersonation(user.id, id, user.tenantId);
  await flash("Kaydedildi.");
  redirect("/dashboard");
}

// ---- Orijinal Firma Yetkilileri listesi (firma-yetkili-panel.js + sayfa betiği) JSON eşdeğerleri ----

type J = { success: boolean; message?: string; errors?: Record<string, string[]>; data?: { is_active: boolean } };
const cuWhere = (T: number, id: number) => and(eq(schema.users.id, id), eq(schema.users.tenantId, T), eq(schema.users.kind, "company"), isNull(schema.users.deletedAt));

/** GET /api/users?is_staff=0 */
export async function listCompanyUsers(p: { start: number; length: number; search: string; isActive: string }) {
  const user = await requirePerm("companies_users.view");
  return companyUsersPage(user.tenantId, p);
}

/** PATCH /api/companies-users/{id}/toggle-status — panel erişimi; kapatınca açık oturumlar da kapanır */
export async function toggleCompanyUserStatus(id: number): Promise<J> {
  const user = await requirePerm("companies_users.update");
  const [u] = await db.select({ a: schema.users.isActive }).from(schema.users).where(cuWhere(user.tenantId, id));
  if (!u) return { success: false, message: "Yetkili bulunamadı." };
  const yeni = !u.a;
  await db.update(schema.users).set({ isActive: yeni, panelAccess: yeni, updatedAt: new Date() }).where(cuWhere(user.tenantId, id));
  if (!yeni) await db.delete(schema.sessions).where(eq(schema.sessions.userId, id));
  await audit({ tenantId: user.tenantId, entityType: "company_user", entityId: id, action: "status_changed", actorUserId: user.id, before: { is_active: u.a }, after: { is_active: yeni } });
  revalidatePath("/admin/companies-users");
  return { success: true, message: yeni ? "Panel erişimi açıldı." : "Panel erişimi kapatıldı.", data: { is_active: yeni } };
}

/** PUT /api/users/{id}/password */
export async function resetCompanyUserPassword(id: number, password: string, confirmation: string): Promise<J> {
  const user = await requirePerm("companies_users.update");
  if (password !== confirmation) return { success: false, message: "Şifreler eşleşmiyor.", errors: { password: ["Şifreler eşleşmiyor."] } };
  const pw = await preparePassword(password);
  if (!pw?.hash) return { success: false, message: pw?.error ?? "Şifre güncellenemedi.", errors: { password: [pw?.error ?? "Şifre güncellenemedi."] } };
  const r = await db.update(schema.users).set({ passwordHash: pw.hash, updatedAt: new Date() }).where(cuWhere(user.tenantId, id)).returning({ id: schema.users.id });
  if (!r.length) return { success: false, message: "Yetkili bulunamadı." };
  await audit({ tenantId: user.tenantId, entityType: "company_user", entityId: id, action: "password_changed", actorUserId: user.id });
  return { success: true, message: "Şifre güncellendi." };
}

/** POST /api/companies-users/{id}/2fa/reset */
export async function resetCompanyUser2fa(id: number): Promise<J> {
  const user = await requirePerm("companies_users.update");
  const r = await db.update(schema.users).set({ totpEnabled: false, totpSecret: null, updatedAt: new Date() }).where(cuWhere(user.tenantId, id)).returning({ id: schema.users.id });
  if (!r.length) return { success: false, message: "Yetkili bulunamadı." };
  await audit({ tenantId: user.tenantId, entityType: "company_user", entityId: id, action: "2fa_reset", actorUserId: user.id });
  return { success: true, message: "2FA sıfırlandı." };
}

/** DELETE /api/users/{id} (liste içinden; yönlendirmesiz) */
export async function deleteCompanyUserJson(id: number): Promise<J> {
  const user = await requirePerm("companies_users.delete");
  const r = await db.update(schema.users).set({ deletedAt: new Date(), isActive: false }).where(cuWhere(user.tenantId, id)).returning({ id: schema.users.id });
  if (!r.length) return { success: false, message: "Silme işlemi başarısız" };
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, id));
  await audit({ tenantId: user.tenantId, entityType: "company_user", entityId: id, action: "deleted", actorUserId: user.id });
  revalidatePath("/admin/companies-users");
  return { success: true };
}

// ---- Orijinal users-form.js (formType: company_user) uç noktaları ----

export async function submitCompanyUserForm(id: number | null, fd: FormData) {
  const user = await requirePerm(id ? "companies_users.update" : "companies_users.create");
  const r = await saveCompanyUserForm(user, id, fd);
  if (r.success) { revalidatePath("/admin/companies-users"); revalidatePath("/admin/companies"); }
  return r;
}
export async function companySearch(q: string, n: number) {
  const user = await requirePerm("companies_users.view");
  return companyChoices(user.tenantId, q, n);
}
export async function referrerSearch(staff: boolean, q: string, n: number, exceptId?: number) {
  const user = await requirePerm("companies_users.view");
  return referrerChoices(user.tenantId, staff, q, n, exceptId);
}

/** Orijinal GET /api/users/{id}/audit (Firma yetkilisi İşlem Geçmişi) */
export async function companyUserAudit(id: number, scope: "all" | "actor" | "target", page: number) {
  const user = await requirePerm("companies_users.audit");
  const { userAuditPage } = await import("@/lib/user-audit");
  return userAuditPage(user.tenantId, id, scope, page);
}
