"use server";

import { flash } from "@/lib/flash";
import { and, desc, eq, ilike, inArray, isNull, ne, or } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePerm, requireUser, } from "@/lib/auth/session";
import { parseForm, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { refreshProgress } from "@/lib/work-orders";
import { computeDefects, missingRequired, resolvePreset, systemResult, type Answers } from "@/lib/report-template/evaluate";
import type { TemplateSchema } from "@/lib/report-template/types";
import { isFile, storeFile } from "@/lib/storage";
import { appUrl, sendMail } from "@/lib/mail";
import { nextReportId } from "@/lib/reports";
import { localDate, formatDate } from "@/lib/utils";
import { intList, opt, optInt } from "@/lib/zod";

type R = typeof schema.reports.$inferSelect;
type CurrentUser = Awaited<ReturnType<typeof requireUser>>;
const tok = () => randomBytes(24).toString("base64url");

async function getReport(user: CurrentUser, id: number) {
  const [r] = await db.select().from(schema.reports).where(and(eq(schema.reports.id, id), eq(schema.reports.tenantId, user.tenantId), isNull(schema.reports.deletedAt)));
  return r ?? null;
}
/** Raporu düzenleyebilir mi: atanmış kişi, havuzdaki rapor ya da tüm raporları gören yönetici */
const canWork = (user: CurrentUser, r: R) => r.assignedUserId === user.id || (r.assignedUserId == null && user.can("reports.create")) || user.can("reports.view");
async function notify(tenantId: number, userId: number | null, title: string, url: string, type = "report") {
  if (userId) await db.insert(schema.notifications).values({ tenantId, userId, type, title, url });
}

/* ───────── Taslak / önceki rapor arama (Başlat modalı) ───────── */
export async function searchTemplates(q: string) {
  const user = await requirePerm("reports.create", "reports.update");
  const t = schema.reportTemplates;
  return db.select({ id: t.id, name: t.name, versionId: t.currentVersionId, isDefault: t.isDefault }).from(t)
    .where(and(eq(t.tenantId, user.tenantId), isNull(t.deletedAt), eq(t.isActive, true), q ? ilike(t.name, `%${q}%`) : undefined))
    .orderBy(desc(t.isDefault), t.name).limit(30);
}

export async function searchPreviousReports(reportId: number, q: string, anyCompany: boolean) {
  const user = await requirePerm("reports.create", "reports.update");
  const r = await getReport(user, reportId);
  if (!r) return [];
  const s = schema.reports;
  return db.select({ id: s.id, no: s.no, serial: s.equipmentSerial, location: s.equipmentLocation, company: schema.companies.name, product: schema.products.serviceName, date: s.reportDate })
    .from(s).innerJoin(schema.companies, eq(schema.companies.id, s.companyId)).innerJoin(schema.products, eq(schema.products.id, s.productId))
    .where(and(eq(s.tenantId, user.tenantId), isNull(s.deletedAt), ne(s.id, reportId), inArray(s.status, ["completed", "approver_pending", "inspector_pending"]),
      anyCompany ? undefined : eq(s.companyId, r.companyId),
      q ? or(ilike(s.no, `%${q}%`), ilike(s.equipmentSerial, `%${q}%`), ilike(s.equipmentLocation, `%${q}%`), ilike(schema.companies.name, `%${q}%`), ilike(schema.products.serviceName, `%${q}%`)) : undefined))
    .orderBy(desc(s.id)).limit(20);
}

/* ───────── Başlat ───────── */
export async function startReport(reportId: number, templateId: number, prefillFromId: number | null) {
  const user = await requirePerm("reports.create", "reports.update");
  const r = await getReport(user, reportId);
  if (!r) return { error: "Rapor bulunamadı." };
  if (r.assignedUserId && r.assignedUserId !== user.id && !user.can("reports.view")) return { error: "Bu rapor başka bir personele atanmış." };
  const [t] = await db.select().from(schema.reportTemplates).where(and(eq(schema.reportTemplates.id, templateId), eq(schema.reportTemplates.tenantId, user.tenantId)));
  if (!t?.currentVersionId) return { error: "Taslağın yayınlanmış sürümü yok." };
  const [ver] = await db.select().from(schema.reportTemplateVersions).where(eq(schema.reportTemplateVersions.id, t.currentVersionId));
  let answers: Answers = {};
  let equip: Partial<R> = {};
  if (prefillFromId) {
    const [src] = await db.select().from(schema.reports).where(and(eq(schema.reports.id, prefillFromId), eq(schema.reports.tenantId, user.tenantId)));
    if (src) {
      const srcVer = src.templateVersionId ? (await db.select({ t: schema.reportTemplateVersions.templateId }).from(schema.reportTemplateVersions).where(eq(schema.reportTemplateVersions.id, src.templateVersionId)))[0] : null;
      // aynı taslaktan ise cevaplar birebir; farklı taslaksa soru kimlikleri eşleşenler taşınır
      const ids = new Set(collectIds(ver.schema));
      answers = Object.fromEntries(Object.entries(src.answers).filter(([k]) => srcVer?.t === templateId || ids.has(k)));
      equip = { equipmentSerial: src.equipmentSerial, equipmentLocation: src.equipmentLocation, findings: src.findings };
    }
  } else answers = await presetAnswers(user.tenantId, r, ver.schema, user.name);
  const [{ periodMonths }] = await db.select({ periodMonths: schema.products.controlPeriodMonths }).from(schema.products).where(eq(schema.products.id, r.productId));
  const today = localDate();
  const next = new Date(); next.setMonth(next.getMonth() + (periodMonths ?? 12));
  await db.update(schema.reports).set({
    templateVersionId: ver.id, answers, ...equip, status: "filling", startedAt: new Date(), assignedUserId: r.assignedUserId ?? user.id,
    isExternalPdf: false, reportDate: r.reportDate ?? today, inspectionAt: r.inspectionAt ?? new Date(), nextInspectionDate: r.nextInspectionDate ?? localDate(next),
  }).where(eq(schema.reports.id, reportId));
  // taslağın uyumlu cihaz/dokümanları varsayılan olarak eklenir
  const [devs, docs] = await Promise.all([
    db.select().from(schema.reportTemplateDevices).where(eq(schema.reportTemplateDevices.templateId, templateId)),
    db.select().from(schema.reportTemplateDocumentations).where(eq(schema.reportTemplateDocumentations.templateId, templateId)),
  ]);
  await db.delete(schema.reportDocumentations).where(eq(schema.reportDocumentations.reportId, reportId));
  if (docs.length) await db.insert(schema.reportDocumentations).values(docs.map((d) => ({ reportId, documentationId: d.documentationId })));
  void devs;
  await audit({ tenantId: user.tenantId, entityType: "report", entityId: reportId, action: "started", actorUserId: user.id, meta: { template: t.name, version: ver.version, prefillFrom: prefillFromId } });
  await refreshProgress(r.workOrderId);
  revalidatePath("/admin/reports");
  return { ok: true, url: `/admin/reports/${reportId}/form` };
}

function collectIds(s: TemplateSchema) {
  return s.sections.flatMap((x) => [x.id, ...x.categories.flatMap((c) => [c.id, ...c.questions.map((q) => q.id)])]);
}

async function presetAnswers(tenantId: number, r: R, s: TemplateSchema, userName: string): Promise<Answers> {
  const [c] = await db.select().from(schema.companies).where(eq(schema.companies.id, r.companyId));
  const [wo] = await db.select().from(schema.workOrders).where(eq(schema.workOrders.id, r.workOrderId));
  const ctx: Record<string, string | null> = {
    "companies.name": c?.name, "companies.address": [c?.address, c?.district, c?.city].filter(Boolean).join(", "), "companies.tax_number": c?.taxNumber ?? null,
    "companies.sgk_no": (c as { sgkNo?: string | null })?.sgkNo ?? null, "work_orders.no": wo?.no, "work_orders.inspection_address": wo?.inspectionAddress,
    "reports.no": r.no, "users.name": userName, today: formatDate(localDate()),
  };
  void tenantId;
  const a: Answers = {};
  for (const sec of s.sections) {
    if (sec.kind === "text" && sec.defaultHtml) a[sec.id] = sec.defaultHtml;
    for (const cat of sec.categories) if (cat.layout === "list") for (const q of cat.questions) if (q.presetAnswer) a[q.id] = resolvePreset(q.presetAnswer, ctx);
  }
  return a;
}

/* ───────── Dış kaynak PDF ───────── */
const PdfSchema = z.object({
  result: z.enum(["suitable", "conditional", "unsuitable"], { error: "Sonuç seçin." }),
  inspectionAt: z.string().min(1, "Muayene tarihi zorunludur."),
  nextInspectionDate: z.iso.date("Gelecek muayene tarihi zorunludur."),
  approverUserId: optInt(),
});
export async function uploadExternalPdf(reportId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm("reports.upload_external_pdf");
  const p = parseForm(PdfSchema, fd);
  if (p.state) return p.state;
  const r = await getReport(user, reportId);
  if (!r) return { error: "Rapor bulunamadı." };
  const f = fd.get("pdf");
  if (!isFile(f)) return { error: "PDF seçin.", fieldErrors: { pdf: ["PDF zorunludur."] } };
  if (!f.name.toLowerCase().endsWith(".pdf")) return { fieldErrors: { pdf: ["Yalnız PDF yüklenebilir."] }, error: "Yalnız PDF yüklenebilir." };
  const needApproval = fd.get("requireApproval") === "on" || !user.can("reports.upload_external_pdf_approved");
  const file = await storeFile({ tenantId: user.tenantId, file: f, ownerType: "report", ownerId: reportId, category: "external_pdf", uploadedBy: user.id });
  const status = needApproval && p.data.approverUserId ? "approver_pending" : "completed";
  await db.update(schema.reports).set({
    isExternalPdf: true, externalPdfFileId: file.id, result: p.data.result, inspectionAt: new Date(p.data.inspectionAt), nextInspectionDate: p.data.nextInspectionDate,
    reportDate: localDate(), approverUserId: p.data.approverUserId, assignedUserId: r.assignedUserId ?? user.id, status,
    startedAt: r.startedAt ?? new Date(), completedAt: new Date(), inspectorApprovedAt: new Date(), approvedAt: status === "completed" ? new Date() : null,
  }).where(eq(schema.reports.id, reportId));
  await audit({ tenantId: user.tenantId, entityType: "report", entityId: reportId, action: "external_pdf_uploaded", actorUserId: user.id, meta: { result: p.data.result } });
  if (status === "approver_pending") await notify(user.tenantId, p.data.approverUserId, `Onayınızı bekleyen rapor: ${r.no}`, `/admin/reports/${reportId}`);
  await refreshProgress(r.workOrderId);
  revalidatePath("/admin/reports");
  await flash("Kaydedildi.");
  redirect(`/admin/reports/${reportId}`);
}

/* ───────── Doldurma formu ───────── */
const FormSchema = z.object({
  no: z.string().trim().min(1, "Rapor no zorunludur."),
  equipmentSerial: opt(), equipmentLocation: opt(), findings: opt(),
  conformityDecider: z.enum(["system", "user"]),
  userResult: z.enum(["suitable", "conditional", "unsuitable", ""]).optional(),
  customConformityText: opt(),
  inspectionAt: z.string().min(1, "Muayene tarihi zorunludur."),
  reportDate: z.iso.date("Rapor tarihi zorunludur."),
  nextInspectionDate: z.iso.date("Gelecek muayene tarihi zorunludur."),
  approverUserId: optInt(),
  deviceIds: intList(), documentationIds: intList(),
  answers: z.string(),
});

export async function saveReportForm(reportId: number, _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePerm("reports.create", "reports.update");
  const intent = String(fd.get("intent") ?? "draft") as "draft" | "complete" | "complete_next";
  const p = parseForm(FormSchema, fd);
  if (p.state) return p.state;
  const r = await getReport(user, reportId);
  if (!r) return { error: "Rapor bulunamadı." };
  if (!canWork(user, r)) return { error: "Bu raporu düzenleme yetkiniz yok." };
  if (["completed", "approver_pending"].includes(r.status)) return { error: "Tamamlanmış rapor düzenlenemez; revize edin." };
  const T = user.tenantId, d = p.data;
  let answers: Answers;
  try { answers = JSON.parse(d.answers); } catch { return { error: "Cevaplar okunamadı." }; }
  if (d.no !== r.no) {
    const [dupe] = await db.select({ id: schema.reports.id }).from(schema.reports).where(and(eq(schema.reports.tenantId, T), eq(schema.reports.no, d.no), ne(schema.reports.id, reportId)));
    if (dupe) return { error: "Bu rapor numarası kullanılıyor.", fieldErrors: { no: ["Kullanımda"] } };
  }
  const [ver] = r.templateVersionId ? await db.select().from(schema.reportTemplateVersions).where(eq(schema.reportTemplateVersions.id, r.templateVersionId)) : [];
  const tplSchema: TemplateSchema = ver?.schema ?? { sections: [] };
  const defects = computeDefects(tplSchema, answers);
  const result = d.conformityDecider === "user" && d.userResult ? d.userResult : systemResult(defects);

  // cihaz anlık görüntüsü + kalibrasyon kontrolü
  const devs = d.deviceIds.length ? await db.select().from(schema.devices).where(and(eq(schema.devices.tenantId, T), inArray(schema.devices.id, d.deviceIds))) : [];
  const inspDay = d.inspectionAt.slice(0, 10);
  const expired = devs.filter((x) => x.hasCalibration && x.nextCalibrationDate && x.nextCalibrationDate < inspDay);
  if (intent !== "draft") {
    const miss = missingRequired(tplSchema, answers);
    const errs: Record<string, string[]> = {};
    if (miss.length) return { error: `Boş bırakılamaz: ${miss.slice(0, 5).join(", ")}${miss.length > 5 ? "…" : ""}`, values: { answers: d.answers } };
    if (expired.length) return { error: `Kalibrasyon süresi geçmiş cihaz kullanılamaz: ${expired.map((x) => x.name).join(", ")}`, fieldErrors: errs };
    if (d.nextInspectionDate <= d.reportDate) return { error: "Gelecek muayene tarihi rapor tarihinden sonra olmalı.", fieldErrors: { nextInspectionDate: ["Geçersiz"] } };
  }
  const completing = intent !== "draft";
  const [urun] = r.productId ? await db.select({ dk: schema.products.inspectionDurationMin }).from(schema.products).where(eq(schema.products.id, r.productId)) : [];
  const sureDk = urun?.dk ?? 60;
  const status: R["status"] = completing ? (d.approverUserId && d.approverUserId !== user.id ? "approver_pending" : "completed") : "filling";
  await db.update(schema.reports).set({
    no: d.no, equipmentSerial: d.equipmentSerial, equipmentLocation: d.equipmentLocation, findings: d.findings, conformityDecider: d.conformityDecider,
    customConformityText: d.customConformityText, inspectionAt: new Date(d.inspectionAt),
    // orijinalde bitiş saati ayrı tutulur (end_time); formda alan olmadığından başlangıç + ürünün muayene süresi yazılır
    inspectionEndAt: new Date(+new Date(d.inspectionAt) + sureDk * 6e4),
    reportDate: d.reportDate, nextInspectionDate: d.nextInspectionDate,
    approverUserId: d.approverUserId ?? (completing ? user.id : null), answers, result: completing ? result : r.result, status, rejectReason: completing ? null : r.rejectReason,
    assignedUserId: r.assignedUserId ?? user.id, startedAt: r.startedAt ?? new Date(),
    ...(completing ? { completedAt: new Date(), inspectorApprovedAt: new Date(), approvedAt: status === "completed" ? new Date() : null, approvedBy: status === "completed" ? user.id : null, appVersion: "web-1.0" } : {}),
  }).where(eq(schema.reports.id, reportId));
  await db.delete(schema.reportDevices).where(eq(schema.reportDevices.reportId, reportId));
  if (devs.length) await db.insert(schema.reportDevices).values(devs.map((x) => ({ reportId, deviceId: x.id, snapshot: { calibration: x.lastCalibrationDate, nextCalibration: x.nextCalibrationDate, serial: x.serialNumber } })));
  await db.delete(schema.reportDocumentations).where(eq(schema.reportDocumentations.reportId, reportId));
  if (d.documentationIds.length) await db.insert(schema.reportDocumentations).values(d.documentationIds.map((documentationId) => ({ reportId, documentationId })));

  if (completing) {
    await audit({ tenantId: T, entityType: "report", entityId: reportId, action: "completed", actorUserId: user.id, meta: { result, defects: defects.length, appVersion: "web-1.0", template: ver?.version } });
    if (status === "approver_pending") await notify(T, d.approverUserId, `Onayınızı bekleyen rapor: ${d.no}`, `/admin/reports/${reportId}`);
    await refreshProgress(r.workOrderId);
  } else await audit({ tenantId: T, entityType: "report", entityId: reportId, action: "draft_saved", actorUserId: user.id });
  revalidatePath(`/admin/reports/${reportId}`);
  if (intent === "complete_next") {
    const nid = await nextReportId(T, r.workOrderId, reportId, user.id);
    await flash("Kaydedildi.");
    redirect(nid ? `/admin/reports/${nid}/form` : `/admin/work-orders/${r.workOrderId}?tab=reports`);
  }
  if (completing) redirect(`/admin/reports/${reportId}`);
  return { ok: true, message: "Taslak kaydedildi." };
}

/** Görsel bölümü için fotoğraf yükleme (doldurma ekranı) */
export async function uploadReportPhoto(reportId: number, fd: FormData) {
  const user = await requirePerm("reports.upload_attachments", "reports.update");
  const r = await getReport(user, reportId);
  if (!r || !canWork(user, r)) return { error: "Yetki yok." };
  const f = fd.get("file");
  if (!isFile(f) || !f.type.startsWith("image/")) return { error: "Görsel seçin." };
  const file = await storeFile({ tenantId: user.tenantId, file: f, ownerType: "report", ownerId: reportId, category: "photo", uploadedBy: user.id });
  return { fileId: file.id };
}

/* ───────── Havuz ───────── */
export async function claimReport(reportId: number) {
  const user = await requirePerm("reports.create");
  await db.update(schema.reports).set({ assignedUserId: user.id }).where(and(eq(schema.reports.id, reportId), eq(schema.reports.tenantId, user.tenantId), isNull(schema.reports.assignedUserId)));
  await audit({ tenantId: user.tenantId, entityType: "report", entityId: reportId, action: "claimed", actorUserId: user.id });
  revalidatePath("/admin/reports");
}
export async function releaseReports(ids: number[]) {
  const user = await requirePerm("reports.release_pool");
  const rows = await db.select().from(schema.reports).where(and(eq(schema.reports.tenantId, user.tenantId), inArray(schema.reports.id, ids)));
  let n = 0;
  for (const r of rows) {
    if (["completed", "approver_pending"].includes(r.status)) continue;
    if (r.assignedUserId !== user.id && !user.can("reports.view")) continue;
    await db.update(schema.reports).set({ assignedUserId: null }).where(eq(schema.reports.id, r.id));
    await audit({ tenantId: user.tenantId, entityType: "report", entityId: r.id, action: "released", actorUserId: user.id });
    n++;
  }
  revalidatePath("/admin/reports");
  return { ok: true, message: `${n} rapor havuza bırakıldı.` };
}
/** Orijinal /leave: cevaplar ve taslak seçimi silinir, rapor başlangıç durumuna döner ve havuza bırakılır */
export async function releaseAndExit(reportId: number) {
  const user = await requirePerm("reports.create", "reports.update");
  const r = await getReport(user, reportId);
  if (!r || !canWork(user, r) || ["completed", "approver_pending"].includes(r.status)) return { error: "Bir hata oluştu." };
  await db.update(schema.reports).set({ templateVersionId: null, answers: {}, status: "pending", startedAt: null, assignedUserId: null, findings: null, customConformityText: null })
    .where(eq(schema.reports.id, reportId));
  await db.delete(schema.reportDevices).where(eq(schema.reportDevices.reportId, reportId));
  await db.delete(schema.reportDocumentations).where(eq(schema.reportDocumentations.reportId, reportId));
  await audit({ tenantId: user.tenantId, entityType: "report", entityId: reportId, action: "left", actorUserId: user.id });
  await refreshProgress(r.workOrderId);
  revalidatePath("/admin/reports");
  await flash("Rapordan ayrıldınız.");
  redirect("/admin/reports/my");
}

/* ───────── Onay / ret ───────── */
async function approveOne(user: CurrentUser, r: R, esign: boolean) {
  if (r.status !== "approver_pending") return false;
  if (r.approverUserId !== user.id && !user.can("reports.approve")) return false;
  await db.update(schema.reports).set({ status: "completed", approvedAt: new Date(), approvedBy: user.id, approverUserId: r.approverUserId ?? user.id, esigned: esign })
    .where(eq(schema.reports.id, r.id));
  await audit({ tenantId: user.tenantId, entityType: "report", entityId: r.id, action: "approved", actorUserId: user.id, meta: { esign } });
  await notify(user.tenantId, r.assignedUserId, `Raporunuz onaylandı: ${r.no}`, `/admin/reports/${r.id}`);
  await refreshProgress(r.workOrderId);
  return true;
}
export async function approveReports(ids: number[], esign = false) {
  const user = await requireUser();
  if (esign && !user.can("reports.esign")) return { error: "E-imza yetkiniz yok." };
  const rows = await db.select().from(schema.reports).where(and(eq(schema.reports.tenantId, user.tenantId), inArray(schema.reports.id, ids)));
  let n = 0;
  for (const r of rows) if (await approveOne(user, r, esign)) n++;
  revalidatePath("/admin/reports");
  return n ? { ok: true, message: `${n} rapor onaylandı.` } : { error: "Onaylanabilir rapor yok." };
}
export async function rejectReports(ids: number[], reason: string) {
  const user = await requireUser();
  if (!reason.trim()) return { error: "Ret gerekçesi zorunludur." };
  const rows = await db.select().from(schema.reports).where(and(eq(schema.reports.tenantId, user.tenantId), inArray(schema.reports.id, ids)));
  let n = 0;
  for (const r of rows) {
    if (r.status !== "approver_pending" || (r.approverUserId !== user.id && !user.can("reports.reject"))) continue;
    await db.update(schema.reports).set({ status: "rejected", rejectReason: reason, completedAt: null, inspectorApprovedAt: null }).where(eq(schema.reports.id, r.id));
    await audit({ tenantId: user.tenantId, entityType: "report", entityId: r.id, action: "rejected", actorUserId: user.id, meta: { reason } });
    await notify(user.tenantId, r.assignedUserId, `Raporunuz reddedildi: ${r.no} — ${reason}`, `/admin/reports/${r.id}/form`);
    await refreshProgress(r.workOrderId);
    n++;
  }
  revalidatePath("/admin/reports");
  return n ? { ok: true, message: `${n} rapor reddedildi.` } : { error: "Reddedilebilir rapor yok." };
}

/* ───────── Revize / sil ───────── */
export async function reviseReport(reportId: number) {
  const user = await requirePerm("reports.revise");
  const r = await getReport(user, reportId);
  if (!r || r.status !== "completed") return;
  const rev = r.revisionNo + 1;
  const base = r.no.replace(/-RV\d+$/, "");
  const { id: _old, ...copy } = r; void _old;
  const [n] = await db.insert(schema.reports).values({
    ...copy, no: `${base}-RV${rev}`, revisionNo: rev, parentReportId: r.id, status: "filling", publicToken: tok(),
    verifyCode: randomBytes(5).toString("hex").toUpperCase(), completedAt: null, inspectorApprovedAt: null, approvedAt: null, approvedBy: null, sentAt: null,
    esigned: false, pdfFileId: null, rejectReason: null, createdAt: new Date(), updatedAt: new Date(),
  }).returning();
  const devs = await db.select().from(schema.reportDevices).where(eq(schema.reportDevices.reportId, r.id));
  if (devs.length) await db.insert(schema.reportDevices).values(devs.map((x) => ({ ...x, reportId: n.id })));
  const docs = await db.select().from(schema.reportDocumentations).where(eq(schema.reportDocumentations.reportId, r.id));
  if (docs.length) await db.insert(schema.reportDocumentations).values(docs.map((x) => ({ ...x, reportId: n.id })));
  await db.update(schema.reports).set({ cancelledAt: new Date() }).where(eq(schema.reports.id, r.id));
  await db.update(schema.labels).set({ reportId: n.id }).where(eq(schema.labels.reportId, r.id));
  await audit({ tenantId: user.tenantId, entityType: "report", entityId: r.id, action: "revised", actorUserId: user.id, meta: { newReportId: n.id, no: n.no } });
  await audit({ tenantId: user.tenantId, entityType: "report", entityId: n.id, action: "created", actorUserId: user.id, meta: { revisionOf: r.no } });
  await flash("Revizyon oluşturuldu.");
  redirect(`/admin/reports/${n.id}/form`);
}

export async function deleteReports(ids: number[]) {
  const user = await requirePerm("reports.delete");
  const rows = await db.select().from(schema.reports).where(and(eq(schema.reports.tenantId, user.tenantId), inArray(schema.reports.id, ids)));
  for (const r of rows) {
    await db.update(schema.reports).set({ deletedAt: new Date() }).where(eq(schema.reports.id, r.id));
    await db.update(schema.labels).set({ status: "empty", reportId: null }).where(eq(schema.labels.reportId, r.id));
    await audit({ tenantId: user.tenantId, entityType: "report", entityId: r.id, action: "deleted", actorUserId: user.id });
    await refreshProgress(r.workOrderId);
  }
  revalidatePath("/admin/reports");
  return { ok: true, message: `${rows.length} rapor silindi.` };
}
export async function deleteReportAndExit(id: number) { await deleteReports([id]); redirect("/admin/reports"); }

/* ───────── Karekod etiketi ───────── */
/** Okunan/yazılan değeri stok koduna çevirir (orijinal DuzlemQrScanner.normalize mantığı: DZL öneki ve ayraçlar önemsiz) */
function normalizeLabel(raw: string) {
  const v = raw.trim();
  const url = v.match(/\/(?:scan|e)\/([^/?#\s]+)/i);
  const core = (url ? url[1] : v).replace(/[^A-Za-z0-9]/g, "").toUpperCase().replace(/^DZL/, "");
  return `DZL-${core}`;
}

/** Rapora bağlı karekodlar */
export async function reportLabels(reportId: number) {
  const user = await requirePerm("reports.create", "reports.update", "reports.view");
  return db.select({ id: schema.labels.id, code: schema.labels.code }).from(schema.labels)
    .where(and(eq(schema.labels.tenantId, user.tenantId), eq(schema.labels.reportId, reportId), eq(schema.labels.status, "assigned"))).orderBy(schema.labels.assignedAt);
}

/** Karekod bağla. mode: "replace" eskileri boşa çıkarır, "add" birden fazlasına izin verir */
export async function assignLabel(reportId: number, value: string, mode: "replace" | "add" | null = "replace") {
  const user = await requirePerm("reports.create", "reports.update");
  const c = normalizeLabel(value);
  const [l] = await db.select().from(schema.labels).where(and(eq(schema.labels.tenantId, user.tenantId), eq(schema.labels.code, c)));
  if (!l) return { error: "Bu karekod sistemde kayıtlı değil. Etiketin karekod stoğumuzdan olduğundan emin olun (üzerinde DZL- ile başlayan bir kod yazar)." };
  if (l.status === "cancelled") return { error: "Bu karekod iptal edilmiş; kullanılamaz." };
  if (l.status === "assigned" && l.reportId === reportId) return { error: "Bu karekod zaten bu rapora bağlı." };
  if (l.status === "assigned") return { error: "Bu karekod başka bir rapora bağlı." };
  const others = await db.select({ id: schema.labels.id, code: schema.labels.code }).from(schema.labels).where(and(eq(schema.labels.reportId, reportId), eq(schema.labels.status, "assigned")));
  if (others.length && mode === null) return { error: "Bu raporda zaten karekod var.", code: "report_has_label" as const, existing: others.map((o) => o.code) };
  if (mode === "replace") await db.update(schema.labels).set({ status: "empty", reportId: null, assignedBy: null, assignedAt: null }).where(and(eq(schema.labels.reportId, reportId), ne(schema.labels.id, l.id)));
  await db.update(schema.labels).set({ status: "assigned", reportId, assignedBy: user.id, assignedAt: new Date() }).where(eq(schema.labels.id, l.id));
  await audit({ tenantId: user.tenantId, entityType: "report", entityId: reportId, action: "label_assigned", actorUserId: user.id, meta: { code: c, mode } });
  revalidatePath(`/admin/reports/${reportId}`);
  return { ok: true, code: c, message: `${c} karekodu rapora bağlandı.` };
}

/** Karekod bağlantısını kaldır: etiket boş stoğa döner */
export async function detachLabel(reportId: number, labelId: number) {
  const user = await requirePerm("reports.create", "reports.update");
  const [l] = await db.update(schema.labels).set({ status: "empty", reportId: null, assignedBy: null, assignedAt: null })
    .where(and(eq(schema.labels.tenantId, user.tenantId), eq(schema.labels.id, labelId), eq(schema.labels.reportId, reportId))).returning({ code: schema.labels.code });
  if (!l) return { error: "Kaldırılamadı." };
  await audit({ tenantId: user.tenantId, entityType: "report", entityId: reportId, action: "label_detached", actorUserId: user.id, meta: { code: l.code } });
  revalidatePath(`/admin/reports/${reportId}`);
  return { ok: true, message: `${l.code} bağlantısı kaldırıldı.` };
}

/* ───────── Müşteriye gönder ───────── */
export async function sendReports(ids: number[], recipientsRaw: string, note: string) {
  const user = await requirePerm("work_orders.send_reports", "reports.download");
  const recipients = recipientsRaw.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
  if (!recipients.length || recipients.some((x) => !z.email().safeParse(x).success)) return { error: "Geçerli e-posta adres(ler)i girin." };
  const rows = await db.select({ r: schema.reports, product: schema.products.serviceName, company: schema.companies.name }).from(schema.reports)
    .innerJoin(schema.products, eq(schema.products.id, schema.reports.productId)).innerJoin(schema.companies, eq(schema.companies.id, schema.reports.companyId))
    .where(and(eq(schema.reports.tenantId, user.tenantId), inArray(schema.reports.id, ids), eq(schema.reports.status, "completed"), isNull(schema.reports.deletedAt)));
  if (!rows.length) return { error: "Gönderilebilir (tamamlanmış) rapor yok." };
  const base = appUrl((await headers()).get("host"));
  const list = rows.map(({ r, product }) => `<li><a href="${base}/r/${r.publicToken}">${r.no}</a> — ${product}${r.equipmentSerial ? ` (${r.equipmentSerial})` : ""}</li>`).join("");
  const subject = `${rows[0].company} — ${rows.length} adet muayene raporu`;
  const trackingToken = tok();
  await sendMail({ to: recipients, subject, html: `<p>Sayın Yetkili,</p>${note ? `<p>${note.replace(/</g, "&lt;")}</p>` : ""}<p>Muayene raporlarınıza aşağıdaki bağlantılardan ulaşabilirsiniz:</p><ul>${list}</ul><p>${user.name}</p><img src="${base}/t/${trackingToken}.gif" width="1" height="1" alt="">` });
  for (const { r } of rows) {
    await db.update(schema.reports).set({ sentAt: new Date() }).where(eq(schema.reports.id, r.id));
    await audit({ tenantId: user.tenantId, entityType: "report", entityId: r.id, action: "email_sent", actorUserId: user.id, meta: { recipients } });
  }
  for (const woId of new Set(rows.map((x) => x.r.workOrderId))) {
    await db.insert(schema.emailDispatches).values({ tenantId: user.tenantId, entityType: "work_order", entityId: woId, recipients, subject, sentBy: user.id, trackingToken, meta: { reportIds: rows.filter((x) => x.r.workOrderId === woId).map((x) => x.r.id) } });
    const [left] = await db.select({ id: schema.reports.id }).from(schema.reports).where(and(eq(schema.reports.workOrderId, woId), isNull(schema.reports.deletedAt), isNull(schema.reports.sentAt), isNull(schema.reports.cancelledAt)));
    if (!left) await db.update(schema.workOrders).set({ status: "sent" }).where(eq(schema.workOrders.id, woId));
  }
  revalidatePath("/admin/reports");
  return { ok: true, message: `${rows.length} rapor ${recipients.join(", ")} adresine gönderildi.` };
}

/** Gönderim için varsayılan alıcılar: firmanın yetkilileri */
export async function defaultRecipients(ids: number[]) {
  const user = await requireUser();
  const [r] = await db.select({ c: schema.reports.companyId }).from(schema.reports).where(and(eq(schema.reports.tenantId, user.tenantId), inArray(schema.reports.id, ids))).limit(1);
  if (!r) return "";
  const emails = await db.select({ e: schema.userEmails.email }).from(schema.users).innerJoin(schema.userEmails, and(eq(schema.userEmails.userId, schema.users.id), eq(schema.userEmails.isPrimary, true)))
    .where(and(eq(schema.users.companyId, r.c), eq(schema.users.isActive, true), isNull(schema.users.deletedAt)));
  return emails.map((x) => x.e).join(", ");
}

/** Toplu başlat: varsayılan taslakla (ürünün taslağı ya da kiracı varsayılanı) */
export async function bulkStart(ids: number[]) {
  const user = await requirePerm("reports.create");
  const rows = await db.select({ r: schema.reports, tpl: schema.products.defaultReportTemplateId }).from(schema.reports).innerJoin(schema.products, eq(schema.products.id, schema.reports.productId))
    .where(and(eq(schema.reports.tenantId, user.tenantId), inArray(schema.reports.id, ids), eq(schema.reports.status, "pending")));
  const [def] = await db.select({ id: schema.reportTemplates.id }).from(schema.reportTemplates).where(and(eq(schema.reportTemplates.tenantId, user.tenantId), eq(schema.reportTemplates.isDefault, true), isNull(schema.reportTemplates.deletedAt)));
  let n = 0;
  for (const { r, tpl } of rows) {
    const t = tpl ?? def?.id;
    if (!t) continue;
    const res = await startReport(r.id, t, null);
    if ("ok" in res) n++;
  }
  return n ? { ok: true, message: `${n} rapor başlatıldı.` } : { error: "Başlatılabilir rapor yok (ürünlerde varsayılan taslak tanımlı olmalı)." };
}

/** Rapor listesinden gönderim: önerilen alıcılar (firma yetkilileri) */
export async function reportRecipients(ids: number[]) {
  const v = await defaultRecipients(ids);
  return v ? v.split(", ") : [];
}
/** Rapor listesinden "Müşteriye Gönder" (tekli/toplu) */
export async function sendSelectedReports(ids: number[], recipients: string[], onlyUnsent: boolean, withSummary: boolean) {
  const user = await requirePerm("work_orders.send_reports", "reports.download");
  const R = schema.reports;
  const reps = await db.select({ id: R.id, result: R.result }).from(R).where(and(eq(R.tenantId, user.tenantId), inArray(R.id, ids), eq(R.status, "completed"), isNull(R.deletedAt), onlyUnsent ? isNull(R.sentAt) : undefined));
  if (!reps.length) return { error: onlyUnsent ? "Gönderilmemiş tamamlanmış rapor yok." : "Gönderilebilir (tamamlanmış) rapor yok." };
  const c = (k: string) => reps.filter((r) => r.result === k).length;
  const note = withSummary ? `Muayene sonuçları özeti: ${reps.length} rapor — Uygun: ${c("suitable")}, Şartlı uygun: ${c("conditional")}, Uygun değil: ${c("unsuitable")}.` : "";
  return sendReports(reps.map((r) => r.id), recipients.join(","), note);
}
