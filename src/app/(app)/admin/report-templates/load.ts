import "server-only";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";

export async function designerOptions(T: number) {
  const [devices, docs] = await Promise.all([
    db.select({ value: schema.devices.id, label: schema.devices.name }).from(schema.devices).where(and(eq(schema.devices.tenantId, T), isNull(schema.devices.deletedAt))).orderBy(asc(schema.devices.name)),
    db.select({ value: schema.documentations.id, label: schema.documentations.name }).from(schema.documentations).where(and(eq(schema.documentations.tenantId, T), isNull(schema.documentations.deletedAt))).orderBy(asc(schema.documentations.name)),
  ]);
  return { devices, documentations: docs };
}

export async function loadTemplate(T: number, id: number) {
  const [t] = await db.select().from(schema.reportTemplates).where(and(eq(schema.reportTemplates.id, id), eq(schema.reportTemplates.tenantId, T), isNull(schema.reportTemplates.deletedAt)));
  if (!t) return null;
  const [dev, doc, ver] = await Promise.all([
    db.select({ id: schema.reportTemplateDevices.deviceId }).from(schema.reportTemplateDevices).where(eq(schema.reportTemplateDevices.templateId, id)),
    db.select({ id: schema.reportTemplateDocumentations.documentationId }).from(schema.reportTemplateDocumentations).where(eq(schema.reportTemplateDocumentations.templateId, id)),
    t.currentVersionId ? db.select({ v: schema.reportTemplateVersions.version }).from(schema.reportTemplateVersions).where(eq(schema.reportTemplateVersions.id, t.currentVersionId)) : Promise.resolve([]),
  ]);
  return { t, deviceIds: dev.map((d) => d.id), documentationIds: doc.map((d) => d.id), version: ver[0]?.v ?? null };
}
