import { apiUser, yanit } from "@/lib/api-auth";
import * as D from "@/lib/teklif-taslak-duzen";
const YAZ = ["offer_templates.create", "offer_templates.update"];
const govde = async (r: Request) => (await r.json().catch(() => ({}))) as Record<string, unknown>;
export async function GET(req: Request, ctx: RouteContext<"/api/offer-templates/[id]/signature-image">) {
  const { u, r } = await apiUser("offer_templates.view", ...YAZ); if (!u) return r;
  return D.imzaGorseli(u, Number((await ctx.params).id), "GET", req);
}
export async function POST(req: Request, ctx: RouteContext<"/api/offer-templates/[id]/signature-image">) {
  const { u, r } = await apiUser(...YAZ); if (!u) return r;
  return D.imzaGorseli(u, Number((await ctx.params).id), "POST", req);
}
export async function DELETE(req: Request, ctx: RouteContext<"/api/offer-templates/[id]/signature-image">) {
  const { u, r } = await apiUser(...YAZ); if (!u) return r;
  return D.imzaGorseli(u, Number((await ctx.params).id), "DELETE", req);
}
