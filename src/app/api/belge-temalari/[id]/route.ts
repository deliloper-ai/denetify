import { apiUser, yanit } from "@/lib/api-auth";
import * as D from "@/lib/teklif-taslak-duzen";
export async function DELETE(_req: Request, ctx: RouteContext<"/api/belge-temalari/[id]">) {
  const { u, r } = await apiUser("offer_templates.update", "report_templates.update"); if (!u) return r;
  return yanit(await D.temaIslem(u, Number((await ctx.params).id), "sil"));
}
