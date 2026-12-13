import { apiUser, yanit } from "@/lib/api-auth";
import { raporTaslakDurum } from "@/lib/rapor-taslak-api";

/** Orijinal PATCH /api/report-templates/{id}/toggle-status */
export async function PATCH(_req: Request, ctx: RouteContext<"/api/report-templates/[id]/toggle-status">) {
  const { u, r } = await apiUser("report_templates.update");
  if (!u) return r;
  const s = await raporTaslakDurum(u.tenantId, u.id, Number((await ctx.params).id));
  return yanit({ status: s.durum, json: s.json });
}
