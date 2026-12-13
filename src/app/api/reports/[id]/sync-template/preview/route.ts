import { apiUser } from "@/lib/api-auth";
import { taslakFarki } from "@/lib/taslak-senkron";

/** Orijinal GET /api/reports/{id}/sync-template/preview */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await apiUser("reports.view", "reports.view_own", "reports.create");
  if ("r" in a) return a.r;
  const f = await taslakFarki(a.u.tenantId, Number((await ctx.params).id));
  if ("hata" in f) return Response.json({ status: "error", message: f.hata }, { status: f.kod });
  return Response.json({ status: "success", data: f.veri });
}
