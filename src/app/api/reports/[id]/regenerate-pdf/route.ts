import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { audit } from "@/lib/audit";

/** Orijinal PATCH /api/reports/{id}/regenerate-pdf: PDF yeniden üretilir; onaylı/e-imzalı raporda onay adımları sıfırlanır. */
export async function PATCH(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await apiUser("reports.regenerate_pdf");
  if ("r" in a) return a.r;
  const id = Number((await ctx.params).id);
  const [r] = await db.select().from(schema.reports).where(and(eq(schema.reports.id, id), eq(schema.reports.tenantId, a.u.tenantId), isNull(schema.reports.deletedAt)));
  if (!r) return Response.json({ status: "error", message: "Rapor bulunamadı." }, { status: 404 });
  if (!["inspector_pending", "approver_pending", "completed"].includes(r.status)) return Response.json({ status: "error", message: "Bu raporun henüz PDF'i yok." }, { status: 422 });
  const onayli = r.status === "completed" || !!r.approvedAt;
  await db.update(schema.reports).set({
    pdfFileId: null, updatedAt: new Date(),
    ...(onayli || r.esigned ? { status: "approver_pending" as const, approvedAt: null, approvedBy: null, esigned: false } : {}),
  }).where(eq(schema.reports.id, id));
  await audit({ tenantId: a.u.tenantId, entityType: "report", entityId: id, action: "pdf_regenerated", actorUserId: a.u.id, meta: { onay_sifirlandi: onayli || r.esigned } });
  return Response.json({ status: "success", message: onayli || r.esigned ? "PDF yeniden oluşturuluyor; rapor yeniden onaya düştü." : "PDF yeniden oluşturuluyor." });
}
