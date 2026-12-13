import { cozulmusCevaplar } from "@/lib/report-yer-tutucu";
import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import QRCode from "qrcode";
import { db, schema } from "@/db";
import { mergeDesign, type TemplateSchema } from "@/lib/report-template/types";
import type { ReportDocProps } from "@/components/reports/report-document";
import { companyProfile } from "@/lib/settings";

/** Rapor + ilişkili tüm bilgiler (form, detay, PDF, misafir görünümü ortak) */
export async function loadReport(where: { id?: number; token?: string; tenantId?: number }) {
  // Geçersiz kimlik (ör. /admin/reports/quick-label → NaN) filtresiz sorguya dönüşmesin
  if ("id" in where && !(Number.isInteger(where.id) && where.id! > 0)) return null;
  if ("token" in where && !where.token) return null;
  const r = schema.reports;
  const assignee = alias(schema.users, "assignee"), approver = alias(schema.users, "approver");
  const [row] = await db.select({
    r, product: schema.products.serviceName, productId: schema.products.id, periodMonths: schema.products.controlPeriodMonths, durationMin: schema.products.inspectionDurationMin,
    defaultTemplateId: schema.products.defaultReportTemplateId,
    company: schema.companies, wo: schema.workOrders, version: schema.reportTemplateVersions, template: schema.reportTemplates,
    assignee: { id: assignee.id, name: assignee.name, regNo: assignee.ministryRegNo, diploma: assignee.diplomaNo, signaturePath: assignee.signaturePath },
    approver: { id: approver.id, name: approver.name, regNo: approver.ministryRegNo, diploma: approver.diplomaNo, signaturePath: approver.signaturePath },
    tenantSlug: schema.tenants.slug,
  }).from(r)
    .innerJoin(schema.products, eq(schema.products.id, r.productId))
    .innerJoin(schema.companies, eq(schema.companies.id, r.companyId))
    .innerJoin(schema.workOrders, eq(schema.workOrders.id, r.workOrderId))
    .innerJoin(schema.tenants, eq(schema.tenants.id, r.tenantId))
    .leftJoin(schema.reportTemplateVersions, eq(schema.reportTemplateVersions.id, r.templateVersionId))
    .leftJoin(schema.reportTemplates, eq(schema.reportTemplates.id, schema.reportTemplateVersions.templateId))
    .leftJoin(assignee, eq(assignee.id, r.assignedUserId))
    .leftJoin(approver, eq(approver.id, r.approverUserId))
    .where(and(
      where.id ? eq(r.id, where.id) : undefined, where.token ? eq(r.publicToken, where.token) : undefined,
      where.tenantId ? eq(r.tenantId, where.tenantId) : undefined, isNull(r.deletedAt),
    ));
  if (!row) return null;
  const [staff] = await db.select({ contractNo: schema.workOrderStaff.contractNo }).from(schema.workOrderStaff)
    .where(and(eq(schema.workOrderStaff.workOrderId, row.r.workOrderId), row.r.assignedUserId ? eq(schema.workOrderStaff.userId, row.r.assignedUserId) : undefined));
  const labels = await db.select({ id: schema.labels.id, code: schema.labels.code }).from(schema.labels).where(and(eq(schema.labels.reportId, row.r.id), eq(schema.labels.status, "assigned"))).orderBy(schema.labels.assignedAt);
  const devices = await db.select({ id: schema.devices.id, name: schema.devices.name, model: schema.devices.model, serial: schema.devices.serialNumber, snapshot: schema.reportDevices.snapshot })
    .from(schema.reportDevices).innerJoin(schema.devices, eq(schema.devices.id, schema.reportDevices.deviceId)).where(eq(schema.reportDevices.reportId, row.r.id));
  const docs = await db.select({ id: schema.documentations.id, name: schema.documentations.name }).from(schema.reportDocumentations)
    .innerJoin(schema.documentations, eq(schema.documentations.id, schema.reportDocumentations.documentationId)).where(eq(schema.reportDocumentations.reportId, row.r.id));
  return { ...row, contractNo: staff?.contractNo ?? null, labelCode: labels.map((l) => l.code).join(", ") || null, labels, devices, docs };
}
export type LoadedReport = NonNullable<Awaited<ReturnType<typeof loadReport>>>;

export const verifyUrl = (base: string, code: string) => `${base}/verify?code=${code}`;

/** Rapor belgesi için tüm görüntü verisi */
export async function reportDocProps(d: LoadedReport, base: string, opts: { photoBase?: string } = {}): Promise<ReportDocProps> {
  const profile = await companyProfile(d.r.tenantId);
  const schemaV: TemplateSchema = d.version?.schema ?? { sections: [] };
  const vurl = verifyUrl(base, d.r.verifyCode);
  const sig = (u: { id: number | null; signaturePath: string | null } | null, role: "inspector" | "approver") =>
    (u?.id && u.signaturePath ? `${base}/api/public/report/${d.r.publicToken}/signature/${role}` : null);
  return {
    design: mergeDesign(d.version?.design), schema: schemaV, answers: cozulmusCevaplar(d),
    meta: {
      no: d.r.no, title: d.template?.name ?? d.product, formNo: d.template?.formNo, controlFormNo: d.template?.controlFormNo,
      companyName: d.company.name, companyAddress: [d.company.address, d.company.district, d.company.city].filter(Boolean).join(", "),
      inspectionAddress: d.wo.inspectionAddress, workOrderNo: d.wo.no, contractNo: d.contractNo, equipmentSerial: d.r.equipmentSerial, equipmentLocation: d.r.equipmentLocation,
      inspectionAt: d.r.inspectionAt, reportDate: d.r.reportDate, nextInspectionDate: d.r.nextInspectionDate, revisionNo: d.r.revisionNo, labelCode: d.labelCode,
    },
    profile, logoUrl: profile.logoFileId ? `${base}/api/public/file/${profile.logoFileId}` : null,
    qrDataUrl: await QRCode.toDataURL(vurl, { margin: 0, width: 200 }), verifyUrl: vurl, verifyCode: d.r.verifyCode,
    inspector: d.assignee?.id ? { name: d.assignee.name!, regNo: d.assignee.regNo, diploma: d.assignee.diploma, signatureUrl: d.r.inspectorApprovedAt || d.r.completedAt ? sig(d.assignee, "inspector") : null } : null,
    approver: d.approver?.id ? { name: d.approver.name!, regNo: d.approver.regNo, diploma: d.approver.diploma, signatureUrl: d.r.approvedAt ? sig(d.approver, "approver") : null } : null,
    status: d.r.status, result: d.r.result, findings: d.r.findings, customConformityText: d.r.customConformityText, esigned: d.r.esigned,
    devices: d.devices.map((x) => ({ name: x.name, model: x.model, serial: x.serial, calibration: (x.snapshot as { calibration?: string } | null)?.calibration ?? null })),
    documentations: d.docs.map((x) => x.name),
    photoUrl: (fileId) => (opts.photoBase ? `${opts.photoBase}/${fileId}` : `${base}/files/${fileId}?inline=1`),
  };
}

/** Aynı iş emrindeki bir sonraki doldurulabilir rapor ("Tamamla ve Sıradaki") */
export async function nextReportId(tenantId: number, woId: number, afterId: number, userId: number) {
  const rows = await db.select({ id: schema.reports.id, a: schema.reports.assignedUserId }).from(schema.reports)
    .where(and(eq(schema.reports.tenantId, tenantId), eq(schema.reports.workOrderId, woId), isNull(schema.reports.deletedAt), inArray(schema.reports.status, ["pending", "filling", "rejected"])));
  return rows.filter((r) => r.id !== afterId && (r.a === userId || r.a == null)).sort((a, b) => a.id - b.id)[0]?.id ?? null;
}
