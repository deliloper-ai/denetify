"use server";

import { flash } from "@/lib/flash";
import { and, desc, eq, max, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePerm } from "@/lib/auth/session";
import { parseForm, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { isFile, storeFile } from "@/lib/storage";
import { LIMITS } from "@/lib/report-template/presets";
import type { Section, TemplateDesign, TemplateSchema } from "@/lib/report-template/types";
import { intList, opt, req } from "@/lib/zod";

const Base = z.object({
  name: req("Taslak adı zorunludur."),
  inspectionType: z.enum(["periodic", "standard_audit", "isg_technical", "maintenance"]),
  description: opt(), formNo: opt(), controlFormNo: opt(),
  deviceIds: intList(), documentationIds: intList(),
  schema: z.string(), design: z.string(),
});

function validateSchema(s: TemplateSchema): string | null {
  if (s.sections.length > LIMITS.sections) return `En fazla ${LIMITS.sections} bölüm eklenebilir.`;
  for (const sec of s.sections) {
    if (!sec.title.trim()) return "Bölüm başlıkları boş olamaz.";
    for (const c of sec.categories) {
      if (c.questions.length > LIMITS.questions) return `Bir kategoride en fazla ${LIMITS.questions} soru olabilir.`;
      for (const q of c.questions) {
        if (!q.text.trim()) return `"${sec.title}" bölümünde metni boş soru var.`;
        if (q.type === "choice" && !(q.options ?? []).filter((o) => o.trim()).length) return `"${q.text}" sorusuna en az bir seçenek ekleyin.`;
        if (q.excel?.cell && !/^[A-Z]{1,3}[0-9]{1,6}$/.test(q.excel.cell)) return `"${q.text}" için Excel hücresi geçersiz (ör. B4).`;
      }
    }
  }
  return null;
}

export async function saveReportTemplate(id: number | null, saveAs: boolean, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm(id && !saveAs ? "report_templates.update" : "report_templates.create");
  const p = parseForm(Base, fd);
  if (p.state) return p.state;
  const publish = fd.get("intent") === "publish";
  const T = user.tenantId;
  let tpl: TemplateSchema, design: TemplateDesign;
  try { tpl = JSON.parse(p.data.schema); design = JSON.parse(p.data.design); } catch { return { error: "Taslak verisi okunamadı." }; }
  const err = validateSchema(tpl);
  if (err) return { error: err };
  if (publish && !tpl.sections.length) return { error: "Yayınlamak için en az bir bölüm ekleyin." };

  const files: Partial<Record<"excelFileId" | "iconFileId" | "coverFileId", number>> = {};
  for (const [field, key, cat] of [["excel", "excelFileId", "excel"], ["icon", "iconFileId", "image"], ["cover", "coverFileId", "image"]] as const) {
    const f = fd.get(field);
    if (isFile(f)) {
      if (field === "excel" && !f.name.toLowerCase().endsWith(".xlsx")) return { error: "Excel şablonu .xlsx olmalı.", fieldErrors: { excel: ["Yalnız .xlsx"] } };
      try { files[key] = (await storeFile({ tenantId: T, file: f, ownerType: "report_template", category: cat, uploadedBy: user.id })).id; }
      catch (e) { return { error: (e as Error).message }; }
    }
  }
  const values = {
    name: p.data.name, inspectionType: p.data.inspectionType, description: p.data.description, formNo: p.data.formNo, controlFormNo: p.data.controlFormNo,
    draftSchema: tpl, draftDesign: design, ...files,
  };
  let tid: number;
  if (id && !saveAs) {
    const [own] = await db.select().from(schema.reportTemplates).where(and(eq(schema.reportTemplates.id, id), eq(schema.reportTemplates.tenantId, T)));
    if (!own) return { error: "Taslak bulunamadı." };
    if (own.createdBy !== user.id && !user.can("report_templates.manage_all")) return { error: "Yalnızca kendi taslaklarınızı düzenleyebilirsiniz." };
    await db.update(schema.reportTemplates).set(values).where(eq(schema.reportTemplates.id, id));
    tid = id;
    await audit({ tenantId: T, entityType: "report_template", entityId: id, action: "updated", actorUserId: user.id });
  } else {
    let src: typeof schema.reportTemplates.$inferSelect | undefined;
    if (id) [src] = await db.select().from(schema.reportTemplates).where(and(eq(schema.reportTemplates.id, id), eq(schema.reportTemplates.tenantId, T)));
    const [r] = await db.insert(schema.reportTemplates).values({
      ...values, tenantId: T, createdBy: user.id,
      excelFileId: files.excelFileId ?? src?.excelFileId, iconFileId: files.iconFileId ?? src?.iconFileId, coverFileId: files.coverFileId ?? src?.coverFileId,
    }).returning();
    tid = r.id;
    await audit({ tenantId: T, entityType: "report_template", entityId: r.id, action: "created", actorUserId: user.id, meta: saveAs ? { copiedFrom: id } : undefined });
  }
  await db.delete(schema.reportTemplateDevices).where(eq(schema.reportTemplateDevices.templateId, tid));
  if (p.data.deviceIds.length) await db.insert(schema.reportTemplateDevices).values(p.data.deviceIds.map((deviceId) => ({ templateId: tid, deviceId })));
  await db.delete(schema.reportTemplateDocumentations).where(eq(schema.reportTemplateDocumentations.templateId, tid));
  if (p.data.documentationIds.length) await db.insert(schema.reportTemplateDocumentations).values(p.data.documentationIds.map((documentationId) => ({ templateId: tid, documentationId })));

  if (publish) {
    const [t] = await db.select().from(schema.reportTemplates).where(eq(schema.reportTemplates.id, tid));
    const [{ v }] = await db.select({ v: max(schema.reportTemplateVersions.version) }).from(schema.reportTemplateVersions).where(eq(schema.reportTemplateVersions.templateId, tid));
    const [ver] = await db.insert(schema.reportTemplateVersions).values({
      tenantId: T, templateId: tid, version: (v ?? 0) + 1, schema: t.draftSchema, design: t.draftDesign, excelFileId: t.excelFileId, publishedBy: user.id,
    }).returning();
    await db.update(schema.reportTemplates).set({ currentVersionId: ver.id }).where(eq(schema.reportTemplates.id, tid));
    await audit({ tenantId: T, entityType: "report_template", entityId: tid, action: "published", actorUserId: user.id, meta: { version: ver.version } });
  }
  revalidatePath("/admin/report-templates");
  if (publish) redirect(`/admin/report-templates?published=${tid}`);
  return { ok: true, message: "Taslak kaydedildi (yayınlanmadı).", values: { savedId: String(tid) } };
}

export async function toggleTemplate(id: number) {
  const user = await requirePerm("report_templates.update");
  const [t] = await db.select({ a: schema.reportTemplates.isActive }).from(schema.reportTemplates).where(and(eq(schema.reportTemplates.id, id), eq(schema.reportTemplates.tenantId, user.tenantId)));
  if (!t) return;
  await db.update(schema.reportTemplates).set({ isActive: !t.a }).where(eq(schema.reportTemplates.id, id));
  await audit({ tenantId: user.tenantId, entityType: "report_template", entityId: id, action: t.a ? "deactivated" : "activated", actorUserId: user.id });
  revalidatePath("/admin/report-templates");
}

export async function setDefaultTemplate(id: number) {
  const user = await requirePerm("report_templates.set_default");
  await db.update(schema.reportTemplates).set({ isDefault: false }).where(and(eq(schema.reportTemplates.tenantId, user.tenantId), ne(schema.reportTemplates.id, id)));
  await db.update(schema.reportTemplates).set({ isDefault: true }).where(and(eq(schema.reportTemplates.id, id), eq(schema.reportTemplates.tenantId, user.tenantId)));
  revalidatePath("/admin/report-templates");
}

export async function deleteTemplate(id: number) {
  const user = await requirePerm("report_templates.delete");
  await db.update(schema.reportTemplates).set({ deletedAt: new Date() }).where(and(eq(schema.reportTemplates.id, id), eq(schema.reportTemplates.tenantId, user.tenantId)));
  await audit({ tenantId: user.tenantId, entityType: "report_template", entityId: id, action: "deleted", actorUserId: user.id });
  revalidatePath("/admin/report-templates");
  await flash("Silindi.");
  redirect("/admin/report-templates");
}

/* Bölüm kütüphanesi */
export async function saveSectionToLibrary(section: Section) {
  const user = await requirePerm("report_templates.create", "report_templates.update");
  await db.insert(schema.sectionLibrary).values({ tenantId: user.tenantId, name: section.title, section, createdBy: user.id });
  return { ok: true };
}
export async function listLibrary() {
  const user = await requirePerm("report_templates.create", "report_templates.update");
  return db.select({ id: schema.sectionLibrary.id, name: schema.sectionLibrary.name, section: schema.sectionLibrary.section }).from(schema.sectionLibrary)
    .where(eq(schema.sectionLibrary.tenantId, user.tenantId)).orderBy(desc(schema.sectionLibrary.id)) as Promise<{ id: number; name: string; section: Section }[]>;
}
export async function deleteLibraryItem(id: number) {
  const user = await requirePerm("report_templates.update");
  await db.delete(schema.sectionLibrary).where(and(eq(schema.sectionLibrary.id, id), eq(schema.sectionLibrary.tenantId, user.tenantId)));
}

/* Kendi tema (tasarım) kaydı */
export async function listThemes() {
  const user = await requirePerm("report_templates.view");
  const { getSetting } = await import("@/lib/settings");
  return getSetting<{ items: { name: string; design: TemplateDesign }[] }>(user.tenantId, "report_themes", { items: [] });
}
export async function saveTheme(name: string, design: TemplateDesign) {
  const user = await requirePerm("report_templates.create", "report_templates.update");
  const { getSetting, setSetting } = await import("@/lib/settings");
  const cur = await getSetting<{ items: { name: string; design: TemplateDesign }[] }>(user.tenantId, "report_themes", { items: [] });
  await setSetting(user.tenantId, "report_themes", { items: [...cur.items.filter((i) => i.name !== name), { name, design }] }, user.id);
}

