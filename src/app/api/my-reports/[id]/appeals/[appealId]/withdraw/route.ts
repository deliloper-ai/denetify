import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { apiUser } from "@/lib/api-auth";
import { audit } from "@/lib/audit";
import { portalRapor } from "@/lib/portal/rapor";

/** Orijinal POST /api/my-reports/{id}/appeals/{appealId}/withdraw: yalnız açık itiraz geri çekilir */
export async function POST(_: Request, ctx: RouteContext<"/api/my-reports/[id]/appeals/[appealId]/withdraw">) {
  const { u, r } = await apiUser("my_reports.appeal");
  if (!u) return r;
  const p = await ctx.params;
  const row = await portalRapor(u, Number(p.id));
  if (!row) return Response.json({ success: false, message: "Rapor bulunamadı." }, { status: 404 });
  const A = schema.reportAppeals;
  const [a] = await db.select().from(A).where(and(eq(A.id, Number(p.appealId) || -1), eq(A.reportId, row.r.id), eq(A.tenantId, u.tenantId)));
  if (!a) return Response.json({ success: false, message: "İtiraz bulunamadı." }, { status: 404 });
  if (a.status !== "open") return Response.json({ success: false, message: "Yalnız açık itiraz geri çekilebilir." }, { status: 422 });
  await db.update(A).set({ status: "withdrawn", updatedAt: new Date() }).where(eq(A.id, a.id));
  await audit({ tenantId: u.tenantId, entityType: "report", entityId: row.r.id, action: "appeal_withdrawn", actorUserId: u.id, meta: { appealId: a.id } });
  return Response.json({ success: true, message: "İtirazınız geri çekildi." });
}
