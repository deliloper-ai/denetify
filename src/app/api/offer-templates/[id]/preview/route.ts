import { apiUser, yanit } from "@/lib/api-auth";
import { appUrl } from "@/lib/mail";
import { teklifTaslakOnizle } from "@/lib/teklif-taslak-api";
import { onizle } from "@/lib/teklif-taslak-duzen";

/** Orijinal GET /api/offer-templates/{id}/preview → {status:"success", html} */
export async function GET(req: Request, ctx: RouteContext<"/api/offer-templates/[id]/preview">) {
  const { u, r } = await apiUser("offer_templates.view");
  if (!u) return r;
  const s = await teklifTaslakOnizle(u.tenantId, Number((await ctx.params).id), appUrl(req.headers.get("host")));
  return yanit({ status: s.durum, json: s.json });
}

/** Orijinal POST /api/offer-templates/{id}/preview {layout_config} (düzenleyicinin önizlemesi) */
export async function POST(req: Request, ctx: RouteContext<"/api/offer-templates/[id]/preview">) {
  const { u, r } = await apiUser("offer_templates.view", "offer_templates.update");
  if (!u) return r;
  return yanit(await onizle(u.tenantId, Number((await ctx.params).id), appUrl(req.headers.get("host"))));
}
