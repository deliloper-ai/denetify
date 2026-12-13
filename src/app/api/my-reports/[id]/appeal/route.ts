import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { audit } from "@/lib/audit";
import { itirazAcilabilir, portalRapor, raporItirazlari } from "@/lib/portal/rapor";
import { isFile, MAX_UPLOAD, storeFile } from "@/lib/storage";

const UZANTI = /\.(pdf|jpe?g|png|webp|docx|xlsx)$/i;

/** Orijinal POST /api/my-reports/{id}/appeal: gerekçe (en az 10 karakter) + en çok 5 kanıt dosyası */
export async function POST(req: Request, ctx: RouteContext<"/api/my-reports/[id]/appeal">) {
  const { u, r } = await apiUser("my_reports.appeal");
  if (!u) return r;
  const row = await portalRapor(u, Number((await ctx.params).id));
  if (!row) return Response.json({ success: false, message: "Rapor bulunamadı." }, { status: 404 });
  if (!itirazAcilabilir(row.r.result, await raporItirazlari(u, row.r.id)))
    return Response.json({ success: false, message: "Bu rapora şu anda itiraz edilemez." }, { status: 422 });
  const fd = await req.formData();
  const reason = String(fd.get("reason") ?? "").trim();
  const dosyalar = fd.getAll("evidence_files[]").filter(isFile);
  const errors: Record<string, string[]> = {};
  if (reason.length < 10) errors.reason = ["Gerekçe en az 10 karakter olmalıdır."];
  else if (reason.length > 2000) errors.reason = ["Gerekçe en çok 2000 karakter olabilir."];
  if (dosyalar.length > 5) errors.evidence_files = ["En çok 5 dosya yükleyebilirsiniz."];
  else if (dosyalar.some((f) => f.size > MAX_UPLOAD)) errors.evidence_files = ["Her dosya en çok 20 MB olabilir."];
  else if (dosyalar.some((f) => !UZANTI.test(f.name))) errors.evidence_files = ["Yalnız PDF, JPG, PNG, WEBP, DOCX veya XLSX dosyası yükleyebilirsiniz."];
  if (Object.keys(errors).length) return Response.json({ success: false, message: Object.values(errors)[0][0], errors }, { status: 422 });

  const [a] = await db.insert(schema.reportAppeals).values({ tenantId: u.tenantId, reportId: row.r.id, companyId: row.r.companyId, appellantUserId: u.id, reason }).returning();
  for (const f of dosyalar) await storeFile({ tenantId: u.tenantId, file: f, ownerType: "report_appeal", ownerId: a.id, category: "other", uploadedBy: u.id });
  await audit({ tenantId: u.tenantId, entityType: "report", entityId: row.r.id, action: "appeal_opened", actorUserId: u.id, meta: { appealId: a.id } });
  if (row.r.assignedUserId) await db.insert(schema.notifications).values({
    tenantId: u.tenantId, userId: row.r.assignedUserId, type: "report_appeal",
    title: `${row.r.no} numaralı rapora itiraz edildi`, body: `${row.firma}: ${reason.slice(0, 200)}`, url: `/admin/report-appeals/${a.id}`,
  });
  return Response.json({ success: true, message: "İtirazınız iletildi." });
}
