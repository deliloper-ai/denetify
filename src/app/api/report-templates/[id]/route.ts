import { apiUser, yanit } from "@/lib/api-auth";
import { raporTaslakSil } from "@/lib/rapor-taslak-api";

/** Orijinal DELETE /api/report-templates/{id} */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/report-templates/[id]">) {
  const { u, r } = await apiUser("report_templates.delete");
  if (!u) return r;
  const s = await raporTaslakSil(u.tenantId, u.id, Number((await ctx.params).id));
  return yanit({ status: s.durum, json: s.json });
}
