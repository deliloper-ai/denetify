"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { isFile, storeFile } from "@/lib/storage";

type Res = { success: boolean; message?: string };
const STATUSES = ["draft", "sent", "approved", "rejected", "expired"] as const;

/** Orijinal PUT /api/offers/{id} {status} — firma detayı Teklif sekmesi */
export async function quoteStatus(id: number, status: (typeof STATUSES)[number]): Promise<Res> {
  const user = await requirePerm("offers.update");
  if (!STATUSES.includes(status)) return { success: false, message: "Geçersiz durum." };
  const [o] = await db.select({ status: schema.offers.status, companyId: schema.offers.companyId }).from(schema.offers)
    .where(and(eq(schema.offers.id, id), eq(schema.offers.tenantId, user.tenantId), isNull(schema.offers.deletedAt)));
  if (!o) return { success: false, message: "Teklif bulunamadı." };
  await db.update(schema.offers).set({ status, decidedAt: status === "approved" || status === "rejected" ? new Date() : null }).where(eq(schema.offers.id, id));
  await audit({ tenantId: user.tenantId, entityType: "offer", entityId: id, action: "status_changed", actorUserId: user.id, before: { status: o.status }, after: { status } });
  revalidatePath(`/admin/companies/${o.companyId}`);
  return { success: true };
}

/** Orijinal DELETE /api/offers/{id} */
export async function quoteDelete(id: number): Promise<Res> {
  const user = await requirePerm("offers.delete");
  const [o] = await db.update(schema.offers).set({ deletedAt: new Date() })
    .where(and(eq(schema.offers.id, id), eq(schema.offers.tenantId, user.tenantId), isNull(schema.offers.deletedAt))).returning({ companyId: schema.offers.companyId });
  if (!o) return { success: false, message: "Teklif bulunamadı." };
  await audit({ tenantId: user.tenantId, entityType: "offer", entityId: id, action: "deleted", actorUserId: user.id });
  revalidatePath(`/admin/companies/${o.companyId}`);
  return { success: true };
}

const CATS = ["documents", "images", "contracts", "certificates", "reports", "other"];
const EXT = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".jpg", ".jpeg", ".png"];

/** Orijinal POST /api/files (company_id, name, description, category, is_public, file) */
export async function fileUpload(fd: FormData): Promise<Res & { errors?: Record<string, string[]> }> {
  const user = await requirePerm("companies.update");
  const companyId = Number(fd.get("company_id"));
  const [c] = await db.select({ id: schema.companies.id }).from(schema.companies)
    .where(and(eq(schema.companies.id, companyId), eq(schema.companies.tenantId, user.tenantId), isNull(schema.companies.deletedAt)));
  if (!c) return { success: false, message: "Firma bulunamadı." };
  const file = fd.get("file");
  const name = String(fd.get("name") ?? "").trim();
  if (!isFile(file)) return { success: false, message: "Lütfen bir dosya seçin", errors: { file: ["Lütfen bir dosya seçin."] } };
  if (!name) return { success: false, message: "Lütfen dosya adı girin", errors: { name: ["Lütfen dosya adı girin."] } };
  if (file.size > 50 * 1024 * 1024) return { success: false, message: "Dosya boyutu 50MB'dan küçük olmalıdır.", errors: { file: ["Dosya boyutu 50MB'dan küçük olmalıdır."] } };
  const ext = "." + (file.name.split(".").pop() ?? "").toLowerCase();
  if (!EXT.includes(ext)) return { success: false, message: "Desteklenmeyen dosya türü.", errors: { file: ["Desteklenmeyen dosya türü."] } };
  const cat = String(fd.get("category") ?? "documents");
  try {
    const row = await storeFile({ tenantId: user.tenantId, file, ownerType: "company", ownerId: companyId, name, description: String(fd.get("description") ?? "").trim() || null,
      category: CATS.includes(cat) ? cat : "other", isPublic: fd.get("is_public") === "1", uploadedBy: user.id });
    await audit({ tenantId: user.tenantId, entityType: "company", entityId: companyId, action: "file_uploaded", actorUserId: user.id, after: { file_id: row.id, name } });
  } catch (e) {
    return { success: false, message: e instanceof Error ? e.message : "Yükleme başarısız" };
  }
  revalidatePath(`/admin/companies/${companyId}`);
  return { success: true };
}

/** Orijinal DELETE /api/files/{id} */
export async function fileDelete(id: number): Promise<Res> {
  const user = await requirePerm("companies.update");
  const [f] = await db.update(schema.files).set({ deletedAt: new Date() })
    .where(and(eq(schema.files.id, id), eq(schema.files.tenantId, user.tenantId), eq(schema.files.ownerType, "company"), isNull(schema.files.deletedAt)))
    .returning({ ownerId: schema.files.ownerId, name: schema.files.name });
  if (!f) return { success: false, message: "Silme başarısız" };
  await audit({ tenantId: user.tenantId, entityType: "company", entityId: f.ownerId ?? 0, action: "file_deleted", actorUserId: user.id, before: { file_id: id, name: f.name } });
  revalidatePath(`/admin/companies/${f.ownerId}`);
  return { success: true };
}
