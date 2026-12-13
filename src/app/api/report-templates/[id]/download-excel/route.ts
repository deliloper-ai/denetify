import { apiUser } from "@/lib/api-auth";
import { raporTaslakExcel } from "@/lib/rapor-taslak-api";

/** Orijinal GET /api/report-templates/{id}/download-excel → taslağın Excel hesaplama dosyası */
export async function GET(req: Request, ctx: RouteContext<"/api/report-templates/[id]/download-excel">) {
  const { u, r } = await apiUser("report_templates.download", "report_templates.view");
  if (!u) return r;
  const f = await raporTaslakExcel(u.tenantId, Number((await ctx.params).id));
  if (!f) return Response.json({ status: "error", message: "Bu taslağa ait Excel dosyası yok." }, { status: 404 });
  return Response.redirect(new URL(`/files/${f}`, req.url), 302);
}
