"use server";

import { flash } from "@/lib/flash";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { parseForm, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { cleanHtml } from "@/lib/html";
import { isFile, storeFile } from "@/lib/storage";
import { req } from "@/lib/zod";

const html = () => z.string().optional().transform((v) => cleanHtml(v));
const Schema = z.object({
  name: req("Taslak adı zorunludur."),
  coverLetterHtml: html(), termsHtml: html(), emailHtml: html(), signatureHtml: html(), customerResponseHtml: html(),
  keepAttachments: z.preprocess((v) => (v == null ? [] : Array.isArray(v) ? v : [v]), z.array(z.coerce.number().int())),
});

export async function saveOfferTemplate(id: number | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm(id ? "offer_templates.update" : "offer_templates.create");
  const p = parseForm(Schema, fd);
  if (p.state) return p.state;
  const T = user.tenantId;
  const { keepAttachments, ...data } = p.data;
  const newIds: number[] = [];
  for (const f of fd.getAll("attachments")) {
    if (!isFile(f)) continue;
    try { newIds.push((await storeFile({ tenantId: T, file: f, ownerType: "offer_template", category: "document", uploadedBy: user.id })).id); }
    catch (e) { return { error: (e as Error).message }; }
  }
  const attachmentFileIds = [...keepAttachments, ...newIds];
  if (id) {
    const [t] = await db.select({ id: schema.offerTemplates.id, createdBy: schema.offerTemplates.createdBy }).from(schema.offerTemplates)
      .where(and(eq(schema.offerTemplates.id, id), eq(schema.offerTemplates.tenantId, T)));
    if (!t) return { error: "Taslak bulunamadı." };
    if (t.createdBy !== user.id && !user.can("offer_templates.manage_all")) return { error: "Yalnız kendi taslaklarınızı düzenleyebilirsiniz." };
    await db.update(schema.offerTemplates).set({ ...data, attachmentFileIds }).where(eq(schema.offerTemplates.id, id));
    await audit({ tenantId: T, entityType: "offer_template", entityId: id, action: "updated", actorUserId: user.id, after: { name: data.name } });
  } else {
    const [r] = await db.insert(schema.offerTemplates).values({ ...data, attachmentFileIds, tenantId: T, createdBy: user.id }).returning({ id: schema.offerTemplates.id });
    id = r.id;
    await audit({ tenantId: T, entityType: "offer_template", entityId: r.id, action: "created", actorUserId: user.id, after: { name: data.name } });
  }
  if (newIds.length) for (const fid of newIds) await db.update(schema.files).set({ ownerId: id }).where(eq(schema.files.id, fid));
  revalidatePath("/admin/offer-templates");
  // orijinal: kaydedince listeye döner ("Yeni taslak oluşturuldu." / "Taslak kaydedildi.")
  await flash(fd.get("_kip") === "save-as" ? "Yeni taslak oluşturuldu." : "Taslak kaydedildi.");
  redirect("/admin/offer-templates");
}

export async function duplicateOfferTemplate(id: number) {
  const user = await requirePerm("offer_templates.duplicate");
  const [t] = await db.select().from(schema.offerTemplates).where(and(eq(schema.offerTemplates.id, id), eq(schema.offerTemplates.tenantId, user.tenantId)));
  if (!t) return;
  const { id: _old, createdAt: _c, updatedAt: _u, ...rest } = t;
  void _old; void _c; void _u;
  const [r] = await db.insert(schema.offerTemplates).values({ ...rest, name: `${t.name} (kopya)`, createdBy: user.id }).returning({ id: schema.offerTemplates.id });
  await audit({ tenantId: user.tenantId, entityType: "offer_template", entityId: r.id, action: "created", actorUserId: user.id, meta: { copiedFrom: id } });
  revalidatePath("/admin/offer-templates");
  await flash("Kaydedildi.");
  redirect(`/admin/offer-templates/${r.id}/edit`);
}

export async function deleteOfferTemplate(id: number) {
  const user = await requirePerm("offer_templates.delete");
  await db.update(schema.offerTemplates).set({ deletedAt: new Date() }).where(and(eq(schema.offerTemplates.id, id), eq(schema.offerTemplates.tenantId, user.tenantId)));
  await audit({ tenantId: user.tenantId, entityType: "offer_template", entityId: id, action: "deleted", actorUserId: user.id });
  revalidatePath("/admin/offer-templates");
  await flash("Silindi.");
  redirect("/admin/offer-templates");
}
