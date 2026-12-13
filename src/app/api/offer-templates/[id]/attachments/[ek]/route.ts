import { apiUser, yanit } from "@/lib/api-auth";
import * as D from "@/lib/teklif-taslak-duzen";
const YAZ = ["offer_templates.create", "offer_templates.update"];
const govde = async (r: Request) => (await r.json().catch(() => ({}))) as Record<string, unknown>;
export async function DELETE(_req: Request, ctx: RouteContext<"/api/offer-templates/[id]/attachments/[ek]">) {
  const { u, r } = await apiUser(...YAZ); if (!u) return r;
  const p = await ctx.params;
  return yanit(await D.ekSil(u.tenantId, Number(p.id), Number(p.ek)));
}
