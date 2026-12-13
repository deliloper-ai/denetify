import { apiUser, yanit } from "@/lib/api-auth";
import { teklifTaslakSil } from "@/lib/teklif-taslak-api";
import { apiNesnesi, kaydet, taslakBul } from "@/lib/teklif-taslak-duzen";

/** Orijinal DELETE /api/offer-templates/{id} */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/offer-templates/[id]">) {
  const { u, r } = await apiUser("offer_templates.delete");
  if (!u) return r;
  const s = await teklifTaslakSil(u.tenantId, u.id, Number((await ctx.params).id));
  return yanit({ status: s.durum, json: s.json });
}

/** Orijinal GET /api/offer-templates/{id} */
export async function GET(_req: Request, ctx: RouteContext<"/api/offer-templates/[id]">) {
  const { u, r } = await apiUser("offer_templates.view", "offers.create", "offers.update");
  if (!u) return r;
  const s = await taslakBul(u.tenantId, Number((await ctx.params).id));
  return s ? Response.json({ success: true, data: await apiNesnesi(s) }) : Response.json({ success: false, message: "Taslak bulunamadı." }, { status: 404 });
}
/** Orijinal PUT /api/offer-templates/{id} */
export async function PUT(req: Request, ctx: RouteContext<"/api/offer-templates/[id]">) {
  const { u, r } = await apiUser("offer_templates.update");
  if (!u) return r;
  return yanit(await kaydet(u, Number((await ctx.params).id), (await req.json().catch(() => ({}))) as Record<string, unknown>));
}
