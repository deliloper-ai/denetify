import "server-only";
import { and, asc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { loadReport, type LoadedReport } from "@/lib/reports";
import { cozulmus, raporNesnesi, surumu, yetkiliKisi } from "@/lib/offline/api";
import { bizimCevap } from "@/lib/offline/bicim";
import { cihazListe } from "@/lib/devices";
import { dokumanListe } from "@/lib/dokuman-api";
import { ayarDegerleri } from "@/lib/system-settings";
import { audit } from "@/lib/audit";
import { saveReportForm } from "@/app/(app)/admin/reports/actions";

/* Orijinal rapor doldurma ekranı (/admin/reports/{id}/form, reports-form.js) için veri ve uçlar:
   GET /api/reports/{id}, PUT /api/reports/{id}/fill, PATCH /api/reports/{id}/revise, POST /api/reports/{id}/capacity-preview,
   GET /api/reports?mine=1&work_order_id=… — yazma işleri mevcut saveReportForm eylemi üzerinden yapılır. */

type U = { id: number; tenantId: number; name: string; can: (k: string) => boolean };
const J = (json: unknown, status = 200) => Response.json(json, { status });
const ONAYDA = ["inspector_pending", "approver_pending", "completed"] as const;

/** reports-form.js'in SSR yükü: window.__DZP k1–k4 */
export async function formYuku(u: U, d: LoadedReport) {
  const y = await yetkiliKisi(d);
  const [k] = d.r.workOrderItemId ? await db.select({ f: schema.workOrderItems.unitPrice, a: schema.workOrderItems.quantity }).from(schema.workOrderItems).where(eq(schema.workOrderItems.id, d.r.workOrderItemId)) : [];
  const data = raporNesnesi(d, d.template?.id ?? null, { version: await surumu(d.r.id), fiyat: k?.f ?? null, adet: k?.a ?? 1 });
  const devices = d.devices.length ? (await cihazListe(u, { ids: d.devices.map((x) => x.id).join(","), length: "50" })).data : [];
  const documentations = d.docs.length ? (await dokumanListe(u.tenantId, { ids: d.docs.map((x) => x.id).join(","), per_page: "50" })).data : [];
  return { data, resolved_defaults: d.r.status === "pending" ? [] : cozulmus(d, { yetkili: y }), devices, documentations };
}

/** GET /api/reports/{id} */
export async function raporGetir(u: U, id: number) {
  const d = await loadReport({ id, tenantId: u.tenantId });
  if (!d) return J({ status: "error", message: "Rapor bulunamadı." }, 404);
  if (!u.can("reports.view") && d.r.assignedUserId && d.r.assignedUserId !== u.id && d.r.approverUserId !== u.id) return J({ status: "error", message: "Bu raporu görüntüleme yetkiniz yok." }, 403);
  const y = await formYuku(u, d);
  return J({ status: "success", ...y });
}

/** Onaylı / onay sürecindeki raporu yerinde revizyona açar (orijinal: revizyon no artar, onay ve e-imzalar sıfırlanır) */
async function yerindeRevize(u: U, d: LoadedReport, gerekce: string) {
  await db.update(schema.reports).set({
    status: "filling", revisionNo: d.r.revisionNo + 1, completedAt: null, inspectorApprovedAt: null, approvedAt: null, approvedBy: null,
    esigned: false, pdfFileId: null, updatedAt: new Date(),
  }).where(eq(schema.reports.id, d.r.id));
  await audit({ tenantId: u.tenantId, entityType: "report", entityId: d.r.id, action: "revised", actorUserId: u.id, meta: { gerekce: gerekce || null, revision_no: d.r.revisionNo + 1 } });
}

/** PATCH /api/reports/{id}/revise {gerekce} */
export async function revize(u: U, id: number, req: Request) {
  const b = (await req.json().catch(() => ({}))) as { gerekce?: string };
  const d = await loadReport({ id, tenantId: u.tenantId });
  if (!d) return J({ status: "error", message: "Rapor bulunamadı." }, 404);
  if (!(ONAYDA as readonly string[]).includes(d.r.status)) return J({ status: "success", already_editable: true, message: "Rapor zaten düzenlenebilir." });
  if (!u.can("reports.revise")) return J({ status: "error", message: "Rapor revize etme yetkiniz yok." }, 403);
  await yerindeRevize(u, d, String(b.gerekce ?? "").trim());
  return J({ status: "success", message: "Rapor revizyona açıldı." });
}

const SONUC: Record<string, "suitable" | "conditional" | "unsuitable"> = {
  suitable: "suitable", uygun: "suitable", conditional: "conditional", minor_fail: "conditional", minor: "conditional", sartli: "conditional",
  unsuitable: "unsuitable", fail: "unsuitable", major: "unsuitable", uygun_degil: "unsuitable",
};
const trIso = (s: unknown) => {
  const t = String(s ?? "").trim();
  const m = t.match(/^(\d{2})\.(\d{2})\.(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d{2}-\d{2}/.test(t) ? t.slice(0, 10) : "";
};
const idler = (v: unknown) => (Array.isArray(v) ? v.map(Number).filter((n) => Number.isInteger(n) && n > 0) : []);

/** PUT /api/reports/{id}/fill {filled_data, meta_data, is_complete, version, serial_no, location, result?, gerekce?} */
export async function doldur(u: U, id: number, req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const d = await loadReport({ id, tenantId: u.tenantId });
  if (!d) return J({ status: "error", message: "Rapor bulunamadı." }, 404);
  if (d.r.assignedUserId && d.r.assignedUserId !== u.id && !u.can("reports.view")) return J({ status: "error", code: "not_assigned", message: "Bu rapor size atanmamış." }, 403);
  const surum = await surumu(id);
  if (Number(b.version) && Number(b.version) < surum) return J({ status: "error", code: "version_conflict", message: "Rapor başka bir oturumda güncellendi.", data: { version: surum } }, 409);
  if ((ONAYDA as readonly string[]).includes(d.r.status)) {
    if (!u.can("reports.revise")) return J({ status: "error", message: "Onaylı rapor düzenlenemez." }, 403);
    if (typeof b.gerekce !== "string") return J({ status: "error", code: "REVIZYON_GEREKCESI", message: "Bu rapor onay sürecinde ya da onaylı; kaydetmek için revizyon gerekçesi girin." }, 422);
    await yerindeRevize(u, d, b.gerekce.trim());
  }
  const filled = (b.filled_data ?? {}) as Record<string, unknown>;
  const meta = (filled._meta ?? {}) as Record<string, unknown>;
  const md = (b.meta_data ?? {}) as Record<string, unknown>;
  const answers = bizimCevap(d.version?.schema, filled);
  const r = d.r;
  const muayene = String(md.inspection_date ?? "").trim().replace(" ", "T").slice(0, 16)
    || (r.inspectionAt ? new Date(r.inspectionAt.getTime() - r.inspectionAt.getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16));
  const raporTarihi = trIso(meta.report_date) || r.reportDate || muayene.slice(0, 10);
  const sonraki = trIso(md.next_inspection_date) || r.nextInspectionDate || "";
  const kullanici = meta.eval_mode === "user";
  const sonuc = SONUC[String(b.result ?? meta.eval_result ?? "")] ?? null;
  const fd = new FormData();
  fd.set("intent", b.is_complete ? "complete" : "draft"); fd.set("no", r.no); fd.set("answers", JSON.stringify(answers));
  fd.set("equipmentSerial", String(b.serial_no ?? "")); fd.set("equipmentLocation", String(b.location ?? ""));
  fd.set("findings", String(meta.findings ?? filled.eval_findings ?? "")); fd.set("conformityDecider", kullanici ? "user" : "system");
  if (kullanici && sonuc) fd.set("userResult", sonuc);
  fd.set("customConformityText", meta.eval_use_custom ? String(meta.eval_custom_text ?? "") : "");
  fd.set("inspectionAt", muayene); fd.set("reportDate", raporTarihi); if (sonraki) fd.set("nextInspectionDate", sonraki);
  const onayci = Number(md.approver_user_id ?? meta.approver_user_id);
  if (onayci && onayci !== u.id) fd.set("approverUserId", String(onayci));
  idler(meta.device_ids).forEach((x) => fd.append("deviceIds", String(x)));
  idler(meta.doc_ids).forEach((x) => fd.append("documentationIds", String(x)));
  try {
    const s = await saveReportForm(id, {}, fd);
    if (s.error) {
      if (s.error.startsWith("Boş bırakılamaz")) return J({ status: "error", code: "required_fields_missing", message: s.error, errors: {} }, 422);
      if (s.fieldErrors?.nextInspectionDate) return J({ status: "error", code: "report_before_inspection", message: s.error }, 422);
      return J({ status: "error", message: s.error }, 422);
    }
  } catch (e) {
    if (!String((e as { digest?: string })?.digest ?? "").startsWith("NEXT_REDIRECT")) throw e;
  }
  return J({ status: "success", message: b.is_complete ? "Muayene tamamlandı." : "Cevaplar kaydedildi.", data: { version: await surumu(id) } });
}

/** POST /api/reports/{id}/capacity-preview {inspection_date:"YYYY-MM-DD HH:MM"} : personelin o günkü mesai doluluğu */
export async function kapasite(u: U, id: number, req: Request) {
  const b = (await req.json().catch(() => ({}))) as { inspection_date?: string };
  const d = await loadReport({ id, tenantId: u.tenantId });
  if (!d) return J({ status: "error", message: "Rapor bulunamadı." }, 404);
  const m = String(b.inspection_date ?? "").match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!m) return J({ status: "error", message: "Geçerli bir muayene tarihi girin." }, 422);
  const gun = m[1];
  const ad = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][new Date(`${gun}T12:00:00`).getDay()];
  const a = await ayarDegerleri(u.tenantId);
  if (a[`working_hours_${ad}_closed`] === "1") return J({ status: "error", code: "day_closed", message: "Bu gün mesai dışı (kapalı gün)." });
  const dk = (s: string) => { const [h, mm] = s.split(":").map(Number); return h * 60 + mm; };
  const bas = dk(a[`working_hours_${ad}_start`] ?? "08:00"), bit = dk(a[`working_hours_${ad}_end`] ?? "18:00");
  const sure = d.durationMin ?? 60;
  const kisi = d.r.assignedUserId ?? u.id;
  const R = schema.reports;
  const dolu = await db.select({ s: R.inspectionAt, e: R.inspectionEndAt }).from(R).where(and(eq(R.tenantId, u.tenantId), eq(R.assignedUserId, kisi), isNull(R.deletedAt), ne(R.id, id),
    inArray(R.status, ["inspector_pending", "approver_pending", "completed"]), sql`(${R.inspectionAt} at time zone 'Europe/Istanbul')::date = ${gun}::date`)).orderBy(asc(R.inspectionAt));
  const kullanilan = dolu.reduce((t, x) => t + (x.s && x.e ? Math.max(0, Math.round((x.e.getTime() - x.s.getTime()) / 6e4)) : 0), 0);
  const pencere = Math.max(0, bit - bas), kalan = Math.max(0, pencere - kullanilan);
  if (m[2]) {
    const t = Number(m[2]) * 60 + Number(m[3]);
    if (t < bas || t + sure > bit) return J({ status: "error", code: "outside_hours", message: `Muayene saati mesai saatleri (${a[`working_hours_${ad}_start`] ?? "08:00"}–${a[`working_hours_${ad}_end`] ?? "18:00"}) dışında kalıyor.` });
  }
  if (sure > kalan) return J({ status: "error", code: "capacity_exceeded", message: `Bu gün için mesai kapasitesi dolu (kalan ${kalan} dk, bu rapor ${sure} dk).` });
  return J({ status: "ok", window_minutes: pencere, used_minutes: kullanilan, available_minutes: kalan, duration: sure });
}

/** GET /api/reports?mine=1&work_order_id= : "Tamamla ve Sıradaki" için iş emrindeki raporlar */
export async function raporListesi(u: U, req: Request) {
  const q = new URL(req.url).searchParams;
  const R = schema.reports, wo = Number(q.get("work_order_id"));
  const k = and(eq(R.tenantId, u.tenantId), isNull(R.deletedAt), wo ? eq(R.workOrderId, wo) : undefined, q.get("mine") === "1" ? eq(R.assignedUserId, u.id) : undefined);
  const start = Math.max(0, Number(q.get("start")) || 0), length = Math.min(100, Math.max(1, Number(q.get("length")) || 25));
  const rows = await db.select({ id: R.id, no: R.no, a: R.assignedUserId, v: R.templateVersionId, s: R.status, tid: schema.reportTemplateVersions.templateId }).from(R)
    .leftJoin(schema.reportTemplateVersions, eq(schema.reportTemplateVersions.id, R.templateVersionId)).where(k).orderBy(asc(R.id)).limit(length).offset(start);
  const ONAY: Record<string, string> = { completed: "approved", approver_pending: "pending_approver", inspector_pending: "pending_inspector", rejected: "rejected" };
  return J({ draw: Number(q.get("draw")) || 1, recordsTotal: rows.length, recordsFiltered: rows.length,
    data: rows.map((x) => ({ id: x.id, report_number: x.no, assigned_user_id: x.a, report_template_id: x.v ? x.tid : null, approval_status: ONAY[x.s] ?? "draft" })) });
}
