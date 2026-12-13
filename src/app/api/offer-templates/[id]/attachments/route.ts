import { apiUser, yanit } from "@/lib/api-auth";
import * as D from "@/lib/teklif-taslak-duzen";
const YAZ = ["offer_templates.create", "offer_templates.update"];
const govde = async (r: Request) => (await r.json().catch(() => ({}))) as Record<string, unknown>;
/** Orijinal POST /api/offer-templates/{id}/attachments (file) */
export async function POST(req: Request, ctx: RouteContext<"/api/offer-templates/[id]/attachments">) {
  const { u, r } = await apiUser(...YAZ); if (!u) return r;
  return yanit(await D.ekYukle(u, Number((await ctx.params).id), await req.formData().catch(() => null)));
}
