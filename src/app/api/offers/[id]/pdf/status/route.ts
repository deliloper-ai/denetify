import { apiUser } from "@/lib/api-auth";
import { teklifBul, yok } from "@/lib/teklif-api";

/** Orijinal GET /api/offers/{id}/pdf/status. PDF istekte üretildiğinden her zaman hazırdır. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { u, r } = await apiUser("offers.view", "offers.view_own");
  if (r) return r;
  const o = await teklifBul(u, Number((await ctx.params).id));
  if (!o) return yok();
  return Response.json({ success: true, status: "success", data: { id: o.id, pdf_status: "ready", pdf_url: `/admin/offers/${o.id}/pdf/view`, has_pdf: true } });
}
