import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { audit } from "@/lib/audit";
import { taslakFarki } from "@/lib/taslak-senkron";

/** Orijinal POST /api/reports/{id}/sync-template: önizleme özeti eskiyse 409; eski içerik denetim kaydına yedeklenir. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await apiUser("reports.view", "reports.view_own", "reports.create");
  if ("r" in a) return a.r;
  const id = Number((await ctx.params).id);
  const body = (await req.json().catch(() => ({}))) as { onizleme_ozeti?: string };
  const f = await taslakFarki(a.u.tenantId, id);
  if ("hata" in f) return Response.json({ status: "error", message: f.hata }, { status: f.kod });
  if (!["filling", "rejected"].includes(f.r.status)) return Response.json({ status: "error", message: "Yalnız doldurulmakta olan rapor taslaktan güncellenebilir." }, { status: 422 });
  if (body.onizleme_ozeti !== f.veri.onizleme_ozeti) return Response.json({ status: "error", message: "Önizleme eskidi; yeniden alınıyor." }, { status: 409 });
  await db.update(schema.reports).set({ templateVersionId: f.yeniSurum, answers: f.yeniCevap, pdfFileId: null, updatedAt: new Date() }).where(eq(schema.reports.id, id));
  await audit({
    tenantId: a.u.tenantId, entityType: "report", entityId: id, action: "template_synced", actorUserId: a.u.id,
    before: { template_version_id: f.r.templateVersionId, answers: f.r.answers }, after: { template_version_id: f.yeniSurum },
    meta: { tasinan: f.veri.tasinan, eslesmeyen: f.veri.eslesmeyen_sayisi },
  });
  return Response.json({ status: "success", message: "Rapor güncel taslağa taşındı; PDF yeniden oluşturuluyor." });
}
