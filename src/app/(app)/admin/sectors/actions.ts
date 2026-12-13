"use server";

import { and, count, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { flash } from "@/lib/flash";
import { slugify } from "@/lib/slug";

export type SectorFormState = { errors?: Partial<Record<"name" | "slug" | "description", string>>; values?: { name: string; slug: string; description: string; is_active: boolean } };

/** Orijinal POST /admin/sectors/create ve PUT /admin/sectors/{id}: hata varsa form alan hatalarıyla geri döner, yoksa listeye yönlendirir */
export async function saveSector(id: number | null, _: SectorFormState, fd: FormData): Promise<SectorFormState> {
  const user = await requirePerm("sectors.all");
  const T = user.tenantId;
  const values = {
    name: String(fd.get("name") ?? "").trim(), slug: String(fd.get("slug") ?? "").trim(),
    description: String(fd.get("description") ?? "").trim(), is_active: fd.get("is_active") === "1",
  };
  const errors: SectorFormState["errors"] = {};
  if (!values.name) errors.name = "Sektör adı alanı zorunludur.";
  else if (values.name.length > 255) errors.name = "Sektör adı en fazla 255 karakter olabilir.";
  if (values.slug.length > 255) errors.slug = "Slug en fazla 255 karakter olabilir.";
  if (values.description.length > 1000) errors.description = "Açıklama en fazla 1000 karakter olabilir.";
  const s = schema.sectors;
  const taken = async (slug: string) => (await db.select({ n: count() }).from(s)
    .where(and(eq(s.tenantId, T), eq(s.slug, slug), id ? ne(s.id, id) : undefined)))[0].n > 0;
  let slug = slugify(values.slug || values.name);
  if (!errors.name && !errors.slug) {
    if (values.slug && await taken(slug)) errors.slug = "Bu slug zaten kullanılıyor.";
    else if (!values.slug) { const base = slug || "sektor"; slug = base; for (let i = 2; await taken(slug); i++) slug = `${base}-${i}`; }
  }
  if (Object.keys(errors).length) return { errors, values };

  const row = { name: values.name, slug, description: values.description || null, isActive: values.is_active };
  if (id) {
    const [old] = await db.select().from(s).where(and(eq(s.id, id), eq(s.tenantId, T)));
    if (!old) redirect("/admin/sectors");
    await db.update(s).set({ ...row, updatedAt: new Date() }).where(and(eq(s.id, id), eq(s.tenantId, T)));
    await audit({ tenantId: T, entityType: "sector", entityId: id, action: "updated", actorUserId: user.id, before: { name: old.name, slug: old.slug, description: old.description, is_active: old.isActive }, after: { ...row } });
    await flash("Sektör başarıyla güncellendi.");
  } else {
    const [r] = await db.insert(s).values({ ...row, tenantId: T }).returning({ id: s.id });
    await audit({ tenantId: T, entityType: "sector", entityId: r.id, action: "created", actorUserId: user.id, after: { ...row } });
    await flash("Sektör başarıyla oluşturuldu.");
  }
  revalidatePath("/admin/sectors");
  redirect("/admin/sectors");
}

/** Orijinal DELETE /admin/sectors/{id} — bağlı firması olan sektör silinmez */
export async function deleteSector(id: number): Promise<{ success: boolean; message?: string }> {
  const user = await requirePerm("sectors.all");
  const s = schema.sectors;
  const [{ n }] = await db.select({ n: count() }).from(schema.companies)
    .where(and(eq(schema.companies.sectorId, id), eq(schema.companies.tenantId, user.tenantId), isNull(schema.companies.deletedAt)));
  if (n > 0) return { success: false, message: "Bu sektöre bağlı firmalar bulunduğu için silinemez." };
  const del = await db.delete(s).where(and(eq(s.id, id), eq(s.tenantId, user.tenantId))).returning({ id: s.id, name: s.name, slug: s.slug });
  if (!del.length) return { success: false, message: "Sektör bulunamadı." };
  await audit({ tenantId: user.tenantId, entityType: "sector", entityId: id, action: "deleted", actorUserId: user.id, before: { name: del[0].name, slug: del[0].slug } });
  revalidatePath("/admin/sectors");
  return { success: true };
}
