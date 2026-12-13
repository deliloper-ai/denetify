import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { loadReport } from "@/lib/reports";
import { offlineSync } from "@/app/offline-report/actions";
import { approveReports, rejectReports, releaseAndExit, startReport, uploadReportPhoto, assignLabel } from "@/app/(app)/admin/reports/actions";
import { cevapCevir, surumu } from "@/lib/offline/api";

/* Orijinal Offline Rapor yazma uçları: var olan rapor eylemlerinin üzerine orijinal istek/yanıt biçimi. */

type U = { id: number; tenantId: number };
const J = (json: unknown, status = 200) => Response.json(json, { status });
const govde = async (req: Request) => { try { return await req.json(); } catch { return {}; } };
const yonlendirmeMi = (e: unknown) => String((e as { digest?: string })?.digest ?? "").startsWith("NEXT_REDIRECT");

/** POST /api/reports/{id}/start {report_template_id} */
export async function baslat(u: U, id: number, req: Request) {
  const b = await govde(req);
  const r = await startReport(id, Number(b.report_template_id), null);
  if ("error" in r && r.error) return J({ status: "error", message: r.error }, r.error.includes("atanmış") ? 409 : 422);
  return J({ status: "success", message: "Rapor başlatıldı", data: { version: await surumu(id) } });
}

/** POST /api/reports/offline-sync {reports:[{report_id, filled_data, is_complete, serial_no?, location?, label_value?}]} */
export async function senkron(u: U, req: Request) {
  const b = await govde(req);
  const liste = Array.isArray(b.reports) ? (b.reports as Record<string, unknown>[]).slice(0, 50) : [];
  const data = [];
  for (const x of liste) {
    const id = Number(x.report_id);
    const d = await loadReport({ id, tenantId: u.tenantId });
    if (!d) { data.push({ report_id: id, status: "error", message: "Rapor bulunamadı." }); continue; }
    if (d.r.assignedUserId && d.r.assignedUserId !== u.id) { data.push({ report_id: id, status: "error", code: "already_taken", message: "Bu raporu başka bir personel üstlendi." }); continue; }
    const cevap = await cevapCevir(id, u.tenantId, (x.filled_data ?? {}) as Record<string, unknown>);
    const s = await offlineSync(id, { answers: cevap ?? {}, equipmentSerial: String(x.serial_no ?? d.r.equipmentSerial ?? ""), equipmentLocation: String(x.location ?? d.r.equipmentLocation ?? "") }, !!x.is_complete);
    if (s.error) { data.push({ report_id: id, status: "error", message: s.error }); continue; }
    let label: unknown;
    if (typeof x.label_value === "string" && x.label_value) {
      const l = await assignLabel(id, x.label_value, "replace").catch(() => ({ error: "Karekod atanamadı." }));
      label = "error" in l && l.error ? { status: "error", message: l.error } : { status: "assigned", code: (l as { code?: string }).code ?? null };
    }
    data.push({ report_id: id, status: "success", version: await surumu(id), ...(label ? { label } : {}) });
  }
  return J({ status: "success", data });
}

/** PATCH /api/reports/{id}/approve */
export async function onayla(id: number) {
  const r = await approveReports([id]);
  return r.error ? J({ status: "error", message: r.error }, 422) : J({ status: "success", message: "Rapor onaylandı" });
}
/** PATCH /api/reports/{id}/reject {note} */
export async function reddet(id: number, req: Request) {
  const b = await govde(req);
  const r = await rejectReports([id], String(b.note ?? "").trim() || "Reddedildi");
  return r.error ? J({ status: "error", message: r.error }, 422) : J({ status: "success", message: "Rapor reddedildi" });
}

/** PATCH /api/reports/{id}/leave {onayla?} */
export async function ayril(u: U, id: number, req: Request) {
  const b = await govde(req);
  const d = await loadReport({ id, tenantId: u.tenantId });
  if (!d) return J({ status: "error", message: "Rapor bulunamadı." }, 404);
  if ((d.r.inspectorApprovedAt || d.r.esigned) && !b.onayla) return J({ status: "error", code: "ONAY_GEREKLI", message: "Bu rapor imzalı / onaylı. Ayrılırsanız rapor sıfırlanacak." }, 409);
  try {
    const r = await releaseAndExit(id);
    if (r?.error) return J({ status: "error", message: r.error }, 422);
  } catch (e) { if (!yonlendirmeMi(e)) throw e; }
  return J({ status: "success", message: "Rapordan ayrıldınız" });
}

/** POST /api/reports/{id}/upload-images (multipart file, block_key) */
export async function gorselYukle(u: U, id: number, req: Request) {
  const fd = await req.formData().catch(() => null);
  if (!fd) return J({ status: "error", message: "Görsel seçin." }, 422);
  const r = await uploadReportPhoto(id, fd);
  if ("error" in r) return J({ status: "error", message: r.error }, 422);
  const [f] = await db.select({ name: schema.files.originalName }).from(schema.files).where(and(eq(schema.files.id, r.fileId), eq(schema.files.tenantId, u.tenantId)));
  return J({ status: "success", data: { uploaded: [{ name: f?.name ?? "foto.jpg", key: `file:${r.fileId}`, url: `/files/${r.fileId}?inline=1` }] } });
}

/** POST /api/reports/{id}/excel-hesapla : hesaplama tarayıcıda (excel-canli) yapılır; sunucu ek değer döndürmez */
export function excelHesapla() {
  return J({ degerler: {}, tablolar: {} });
}
