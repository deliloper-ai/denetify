import "server-only";
import { nit } from "@/lib/nitelik";
import { and, asc, desc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { loadReport, type LoadedReport } from "@/lib/reports";
import { ayarDegerleri } from "@/lib/system-settings";
import { tatilHaritasi } from "@/lib/tatiller";
import { bizimCevap, orijinalCevap, orijinalIcerik } from "@/lib/offline/bicim";
import type { Answers } from "@/lib/report-template/evaluate";

/* Orijinal Offline Rapor uygulamasının (/offline-report) beklediği /api/reports/offline-* yanıtları. */

type U = { id: number; tenantId: number; name: string; can: (k: string) => boolean };
const J = (json: unknown, status = 200) => Response.json(json, { status, headers: { "Cache-Control": "max-age=0, must-revalidate, no-cache, no-store, private" } });
const iso = (d: Date | null | undefined) => (d ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "medium" }).format(d).replace(" ", "T") + "+03:00" : null);
const yerel = (d: Date | null | undefined) => (d ? new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "medium" }).format(d) : null);
const trTarih = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : "");
const gun = (d: Date | null | undefined) => (d ? new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(d) : null);
const saat = (d: Date | null | undefined) => (d ? new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" }).format(d) : "");
const simdi = () => iso(new Date())!;

const ROZET = (renk: string, ikon: string, metin: string) => `<span class="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full ${renk}"><span class="material-icons text-[14px]">${ikon}</span><span>${metin}</span></span>`;
const GRI = "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300";
/** Bizim durum → orijinal sonuç / onay alanları */
export function durumAlanlari(d: LoadedReport) {
  const r = d.r, dolu = Object.keys(r.answers ?? {}).length > 0;
  let sonuc = ["pending", "Başlangıç", ROZET(GRI, "radio_button_unchecked", "Başlangıç")];
  if (r.status === "filling" || r.status === "rejected") sonuc = dolu
    ? ["pending", "Dolduruluyor", ROZET("bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200", "edit_note", "Dolduruluyor")]
    : ["pending", "Taslak Seçildi", ROZET("bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200", "description", "Taslak Seçildi")];
  if (["inspector_pending", "approver_pending", "completed"].includes(r.status)) {
    const m: Record<string, [string, string, string]> = { suitable: ["Uygun", "bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200", "check_circle"], conditional: ["Şartlı Uygun", "bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200", "warning"], unsuitable: ["Uygun Değil", "bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200", "cancel"] };
    const x = m[r.result] ?? m.suitable;
    sonuc = [r.result === "pending" ? "suitable" : r.result, x[0], ROZET(x[1], x[2], x[0])];
  }
  const onay: [string, string, string] = r.status === "completed" ? ["approved", "Onaylandı", ROZET("bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200", "verified", "Onaylandı")]
    : r.status === "rejected" ? ["rejected", "Reddedildi", ROZET("bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200", "block", "Reddedildi")]
    : r.status === "approver_pending" || r.status === "inspector_pending" ? [r.status === "approver_pending" ? "pending_approver" : "pending_inspector", "Onay Bekliyor", ROZET("bg-orange-100 dark:bg-orange-900 text-orange-800 dark:text-orange-200", "hourglass_top", "Onay Bekliyor")]
    : ["draft", "Taslak", ROZET(GRI, "edit", "Taslak")];
  return { sonuc, onay };
}

/** %…% hazır cevap değerleri (orijinal anahtar kümesi) */
export function cozulmus(d: LoadedReport, kisi: { yetkili?: { name: string; title: string | null; phone: string | null; email: string | null } | null }) {
  const r = d.r, c = d.company;
  const y = kisi.yetkili, bas = saat(r.inspectionAt), bit = saat(r.inspectionEndAt);
  const adres = c.address ?? "", rt = d.template?.name ?? "";
  const m: Record<string, string> = {
    "work_order_reports.report_number": r.no, "work_order_reports.created_at": trTarih(gun(r.createdAt)), "work_order_reports.report_date": trTarih(r.reportDate),
    "work_order_reports.inspection_date": trTarih(gun(r.inspectionAt)), "work_order_reports.next_inspection_date": trTarih(r.nextInspectionDate),
    "work_order_reports.start_time": bas, "work_order_reports.end_time": bit, "work_order_reports.contract_id": d.contractNo ?? "",
    "work_order_reports.service_name": d.product, "work_order_reports.service_code": "", "work_orders.number": d.wo.no, "work_orders.date": "",
    "work_orders.start_date": "", "work_orders.end_date": "", "work_orders.inspection_address": "",
    "companies.name": c.name, "companies.trade_name": c.tradeTitle ?? c.name, "companies.address": adres, "companies.phone": c.phone ?? "",
    "companies.email": y?.email ?? c.email ?? "", "companies.tax_number": c.taxNumber ?? "", "companies.tax_office": c.taxOffice ?? "", "companies.sgk_registration_no": c.sgkNo ?? "",
    "companies.city": c.city ?? "", "companies.district": c.district ?? "", "companies.website": c.website ?? "",
    "companies.contact_person_name": y?.name ?? "", "companies.contact_person_title": y?.title ?? "", "companies.contact_person_phone": y?.phone ?? "", "companies.contact_person_email": y?.email ?? "",
    "company_branches.name": "", "company_branches.address": "", "company_branches.phone": "", "company_branches.email": "", "company_branches.city": "", "company_branches.district": "",
    "company_officials.name": y?.name ?? "", "company_officials.title": y?.title ?? "", "company_officials.phone": y?.phone ?? "", "company_officials.email": y?.email ?? "",
    "inspectors.name": "", "inspectors.title": "", "assigned_users.name": d.assignee?.name ?? "", "approvers.name": d.approver?.name ?? "",
    "devices.name": "", "devices.manufacturer": "", "devices.model": "", "devices.serial_number": "", "devices.last_calibration_date": "", "devices.next_calibration_date": "",
    "documentations.name": "", "documentations.description": "", firma_ad: c.name, rapor_taslak_adi: rt, personel_adi: d.assignee?.name ?? "",
    bakanlik_kayit_no: d.assignee?.regNo ?? "", rapor_tarihi: trTarih(r.reportDate), ekipman_no: r.equipmentSerial ?? "", rapor_no: r.no,
    muayene_baslangic_tarihi: r.inspectionAt ? `${trTarih(gun(r.inspectionAt))} ${bas}` : "", muayene_bitis_tarihi: r.inspectionEndAt ? `${trTarih(gun(r.inspectionEndAt))} ${bit}` : "",
    muayene_baslangic: bas, muayene_bitis: bit, firma_adi: c.name, firma_adres: adres, firma_telefon: c.phone ?? "", firma_email: y?.email ?? c.email ?? "",
    firma_vergi_no: c.taxNumber ?? "", firma_sgk_no: c.sgkNo ?? "", sozlesme_no: d.contractNo ?? "", cihaz_adi: "", cihaz_seri_no: "", device_name: "",
    device_manufacturer: "", device_serial: "", device_calibration_date: "", device_calibration_expiry: "", documentation_name: "", documentation_description: "",
  };
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [`%${k}%`, v]));
}

export async function yetkiliKisi(d: LoadedReport) {
  const w = d.wo as typeof d.wo & { contactUserId?: number | null };
  if (!w.contactUserId) return null;
  const [k] = await db.select({ name: schema.users.name, title: schema.users.title, phone: schema.users.phone, email: schema.userEmails.email }).from(schema.users)
    .leftJoin(schema.userEmails, and(eq(schema.userEmails.userId, schema.users.id), eq(schema.userEmails.isPrimary, true))).where(eq(schema.users.id, w.contactUserId));
  return k ?? null;
}

function meta(d: LoadedReport) {
  const r = d.r;
  return { inspection_date: r.inspectionAt ? `${trTarih(gun(r.inspectionAt))} ${saat(r.inspectionAt)}` : null, report_date: trTarih(r.reportDate) || null,
    next_inspection_date: trTarih(r.nextInspectionDate) || null, approver_user_id: r.approverUserId, device_ids: d.devices.map((x) => x.id), doc_ids: d.docs.map((x) => x.id),
    findings: r.findings, eval_mode: r.conformityDecider === "user" ? "user" : "system", eval_result: r.conformityDecider === "user" ? r.result : null,
    eval_use_custom: !!r.customConformityText, eval_custom_text: r.customConformityText };
}

/** Kayıt sürümü: başlatma + her kayıt/senkron bir artar (orijinal "version") */
export async function surumu(id: number) {
  const [x] = await db.select({ n: sql<number>`count(*)` }).from(schema.auditLogs)
    .where(and(eq(schema.auditLogs.entityType, "report"), eq(schema.auditLogs.entityId, id), inArray(schema.auditLogs.action, ["saved", "draft_saved", "completed"])));
  return 1 + Number(x?.n ?? 0);
}
const tutar = (v: string | null | undefined) => (v == null ? null : Number(v).toFixed(2));

/** Tek rapor → orijinal "report" nesnesi */
export function raporNesnesi(d: LoadedReport, sablonId: number | null, ek: { version: number; fiyat: string | null; adet: number }) {
  const r = d.r, { sonuc, onay } = durumAlanlari(d), bas = r.status !== "pending";
  const sema = d.version?.schema ?? null;
  return {
    id: r.id, work_order_id: r.workOrderId, assigned_user_id: r.assignedUserId, approver_user_id: r.approverUserId, contract_id: r.status !== "pending" ? d.contractNo : null,
    report_template_id: bas ? sablonId : null, product_id: d.productId, name: d.product, service_code: null, quantity: 1, unit_price: tutar(ek.fiyat), total: tutar(ek.fiyat),
    control_period: d.periodMonths ?? 12, is_accredited: false, has_multiple_points: false, additional_points: 0, additional_point_price: "0.00",
    report_number: r.no, revision_no: r.revisionNo, rv_etiketi: true, inspector_id: null, inspection_date: bas ? gun(r.inspectionAt) : null,
    next_inspection_date: bas ? r.nextInspectionDate : null, result: sonuc[0], result_text: sonuc[1], approval_status: onay[0], approval_text: onay[1],
    requires_approval: true, inspector_approved_at: iso(r.inspectorApprovedAt), approver_approved_at: iso(r.approvedAt), findings: r.findings, conclusion: null,
    photos: null, has_pdf: !!r.pdfFileId, pdf_status: r.pdfFileId ? "ready" : "none", has_external_pdf: r.isExternalPdf, esign_signatures: [], is_esigned: r.esigned,
    notes: null, serial_no: r.equipmentSerial, location: r.equipmentLocation, created_at: yerel(r.createdAt), updated_at: yerel(r.updatedAt), version: ek.version,
    result_badge: sonuc[2], approval_badge: onay[2], is_external_source: r.isExternalPdf, product: { id: d.productId, service_name: d.product }, product_name: d.product,
    assigned_user: d.assignee?.id ? { id: d.assignee.id, name: d.assignee.name } : null, approver_user: d.approver?.id ? { id: d.approver.id, name: d.approver.name } : null,
    work_order: { id: d.wo.id, work_order_number: d.wo.no, company: { id: d.company.id, name: d.company.name } },
    report_template: bas && d.template ? { id: d.template.id, name: d.template.name, inspection_type: d.template.inspectionType === "periodic" ? "Periyodik Kontrol" : d.template.inspectionType } : null,
    filled_data: bas && Object.keys(r.answers ?? {}).length ? orijinalCevap(sema, r.answers as Answers, meta(d)) : null,
    report_data: bas && sema ? orijinalIcerik(sema, d.version?.design, `t${d.template?.id}`) : null,
    ...(bas ? { inspector: null } : {}), ...(d.labelCode ? { assigned_label_code: d.labelCode } : {}),
  };
}

/** Kullanıcının çevrimdışı açabileceği raporlar (bana atanan ya da iş emrimdeki havuz) */
async function acikRaporlar(u: U) {
  const R = schema.reports;
  return (await db.select({ id: R.id }).from(R).where(and(eq(R.tenantId, u.tenantId), isNull(R.deletedAt), isNull(R.cancelledAt),
    inArray(R.status, ["pending", "filling", "rejected"]),
    or(eq(R.assignedUserId, u.id), and(isNull(R.assignedUserId), sql`exists (select 1 from work_order_staff s where s.work_order_id = ${nit(R.workOrderId)} and s.user_id = ${u.id})`)),
  )).orderBy(asc(R.id))).map((x) => x.id);
}

export async function calismaSaatleri(u: U) {
  const a = await ayarDegerleri(u.tenantId);
  const gunler = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  const schedule = Object.fromEntries(gunler.map((g) => [g, { start: a[`working_hours_${g}_start`] ?? "08:00", end: a[`working_hours_${g}_end`] ?? "18:00", closed: a[`working_hours_${g}_closed`] === "1" }]));
  const b = new Date(); b.setDate(b.getDate() - 7);
  const s = new Date(); s.setDate(s.getDate() + 45);
  const busyFrom = gun(b)!, busyTo = gun(s)!;
  const busy: Record<string, unknown[]> = {};
  const R = schema.reports;
  const dolu = await db.select({ s: R.inspectionAt, e: R.inspectionEndAt }).from(R).where(and(eq(R.tenantId, u.tenantId), eq(R.assignedUserId, u.id), isNull(R.deletedAt), sql`${R.status} not in ('pending','filling','rejected')`,
    gte(R.inspectionAt, new Date(busyFrom)), lte(R.inspectionAt, new Date(busyTo + "T23:59:59"))));
  for (const x of dolu) if (x.s && x.e) (busy[gun(x.s)!] ??= []).push({ s: `${gun(x.s)} ${saat(x.s)}`, e: `${gun(x.e)} ${saat(x.e)}` });
  for (const [t, yarim] of Object.entries(tatilHaritasi(busyFrom, busyTo))) (busy[t] ??= []).push({ k: "tatil", a: yarim === 2 ? 0 : 1 });
  const urunler = await db.select({ id: schema.products.id, d: schema.products.inspectionDurationMin }).from(schema.products).where(and(eq(schema.products.tenantId, u.tenantId), isNull(schema.products.deletedAt)));
  return { schedule, busy, busy_from: busyFrom, busy_to: busyTo,
    products: Object.fromEntries(urunler.map((p) => [String(p.id), { inspection_duration: p.d, has_multiple_points: false, additional_point_duration: null }])) };
}

/** GET /api/reports/offline-data?motor= */
export async function offlineData(u: U) {
  const data = [];
  for (const id of await acikRaporlar(u)) {
    const d = await loadReport({ id, tenantId: u.tenantId });
    if (!d) continue;
    const y = await yetkiliKisi(d);
    const [k] = d.r.workOrderItemId ? await db.select({ f: schema.workOrderItems.unitPrice, a: schema.workOrderItems.quantity }).from(schema.workOrderItems).where(eq(schema.workOrderItems.id, d.r.workOrderItemId)) : [];
    data.push({ report: raporNesnesi(d, d.template?.id ?? null, { version: await surumu(id), fiyat: k?.f ?? null, adet: k?.a ?? 1 }), contact: y ? { name: y.name, email: y.email, phone: y.phone } : null,
      resolved_defaults: d.r.status === "pending" ? [] : cozulmus(d, { yetkili: y }), devices: [], documentations: [] });
  }
  const cihazlar = await db.select().from(schema.devices).where(and(eq(schema.devices.tenantId, u.tenantId), isNull(schema.devices.deletedAt), eq(schema.devices.status, "active"))).orderBy(asc(schema.devices.id));
  return J({ status: "success", success: true, data, synced_at: simdi(), user: { id: u.id, name: u.name },
    assigned_devices: cihazlar.map((c) => ({ id: c.id, name: c.name, serial_number: c.serialNumber, manufacturer: c.manufacturer, model: c.model, usage_type: c.usageType, status: c.status,
      photo_url: null, kalibrasyon_vadesi: c.nextCalibrationDate, schedules: [] })),
    all_documentations: [], working_hours: await calismaSaatleri(u), excel_models: {} });
}

/** GET /api/reports/offline-templates?start=&length=&since= */
export async function offlineTemplates(u: U, req: Request) {
  const q = new URL(req.url).searchParams, start = Math.max(0, Number(q.get("start")) || 0), length = Math.min(100, Math.max(1, Number(q.get("length")) || 50));
  const t = schema.reportTemplates, v = schema.reportTemplateVersions;
  const tum = await db.select({ t, v }).from(t).innerJoin(v, eq(v.id, t.currentVersionId))
    .where(and(eq(t.tenantId, u.tenantId), isNull(t.deletedAt), eq(t.isActive, true))).orderBy(desc(t.isDefault), asc(t.name));
  const sayfa = tum.slice(start, start + length);
  return J({ status: "success", success: true, data: sayfa.map(({ t: x, v: y }) => ({
    id: x.id, name: x.name, inspection_type: x.inspectionType === "periodic" ? "Periyodik Kontrol" : x.inspectionType, description: x.description,
    content: orijinalIcerik(y.schema, y.design, `t${x.id}`), compatible_devices: [], compatible_documentations: [], updated_at: x.updatedAt?.toISOString().replace("Z", "000Z") ?? null,
  })), total: tum.length, drops: [], full: true, synced_at: simdi() });
}

/** GET /api/reports/offline-autofill-sources?limit=&cursor=&since= : önceki raporlardan otomatik doldurma kaynakları */
export async function autofillSources(u: U, req: Request) {
  const q = new URL(req.url).searchParams, limit = Math.min(500, Math.max(1, Number(q.get("limit")) || 200)), cursor = Number(q.get("cursor")) || 0;
  const R = schema.reports;
  const ids = (await db.select({ id: R.id }).from(R).where(and(eq(R.tenantId, u.tenantId), isNull(R.deletedAt), sql`${R.templateVersionId} is not null`,
    sql`${R.answers} <> '{}'::jsonb`, cursor ? sql`${R.id} < ${cursor}` : undefined)).orderBy(desc(R.id)).limit(limit + 1)).map((x) => x.id);
  const more = ids.length > limit, data = [];
  for (const id of ids.slice(0, limit)) {
    const d = await loadReport({ id, tenantId: u.tenantId });
    if (!d) continue;
    data.push({ id, t: d.template?.id ?? null, no: d.r.no, n: d.product, s: d.r.equipmentSerial, l: d.r.equipmentLocation, c: d.company.name, ci: d.company.id,
      w: d.wo.no, p: d.product, d: gun(d.r.inspectionAt), u: iso(d.r.updatedAt), a: orijinalCevap(d.version?.schema, d.r.answers as Answers) });
  }
  return J({ status: "success", data, drops: [], more, next_cursor: more ? data[data.length - 1]?.id ?? null : null, max_sources: 5000, capped: false, full: true, synced_at: simdi() });
}

/** GET /api/reports/offline-labels : boş karekod stoğu */
export async function offlineLabels(u: U) {
  const l = await db.select({ id: schema.labels.id, code: schema.labels.code }).from(schema.labels)
    .where(and(eq(schema.labels.tenantId, u.tenantId), eq(schema.labels.status, "empty"))).orderBy(asc(schema.labels.id)).limit(5000);
  return J({ status: "success", data: l.map((x) => ({ id: x.id, code: x.code })) });
}

/** GET /api/reports/staff-users?search=&per_page= : onaylayıcı seçimi */
export async function staffUsers(u: U, req: Request) {
  const q = new URL(req.url).searchParams, ara = (q.get("search") ?? "").trim(), adet = Math.min(100, Number(q.get("per_page")) || 50);
  const us = schema.users;
  const l = await db.select({ id: us.id, name: us.name }).from(us).where(and(eq(us.tenantId, u.tenantId), eq(us.kind, "staff"), isNull(us.deletedAt), eq(us.isActive, true),
    sql`${us.id} <> ${u.id}`, ara ? sql`${us.name} ilike ${"%" + ara + "%"}` : undefined)).orderBy(asc(us.name)).limit(adet);
  const izinli = [];
  for (const k of l) {
    const [rol] = await db.select({ n: sql<number>`count(*)` }).from(schema.users).innerJoin(schema.rolePermissions, eq(schema.rolePermissions.roleId, schema.users.roleId))
      .where(and(eq(schema.users.id, k.id), eq(schema.rolePermissions.permissionKey, "reports.approve")));
    if (Number(rol?.n) > 0) izinli.push(k);
  }
  return J({ status: "success", data: izinli });
}

/** Orijinal filled_data → bizim cevaplar (rapor şemasına göre) */
export async function cevapCevir(id: number, tenantId: number, filled: Record<string, unknown>) {
  const d = await loadReport({ id, tenantId });
  return d ? bizimCevap(d.version?.schema, filled) : null;
}
