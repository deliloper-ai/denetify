import { apiUser } from "@/lib/api-auth";
import { teklifBul, yok } from "@/lib/teklif-api";

/** Orijinal POST /api/offers/{id}/pdf/regenerate. PDF her açılışta güncel veriden üretilir; kuyruk yoktur. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { u, r } = await apiUser("offers.view", "offers.view_own");
  if (r) return r;
  const o = await teklifBul(u, Number((await ctx.params).id));
  if (!o) return yok();
  return Response.json({ success: true, message: "PDF yeniden oluşturuluyor.", data: { id: o.id, pdf_status: "ready" } });
}
