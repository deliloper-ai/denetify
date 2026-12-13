import { apiUser, yanit } from "@/lib/api-auth";
import * as D from "@/lib/teklif-taslak-duzen";
export async function GET(_req: Request, ctx: RouteContext<"/api/belge-temalari/[id]/disa-aktar">) {
  const { u, r } = await apiUser(); if (!u) return r;
  const s = await D.temaIslem(u, Number((await ctx.params).id), "disa");
  if (s.status !== 200) return yanit(s);
  return new Response(JSON.stringify(s.json, null, 2), { headers: { "Content-Type": "application/json; charset=UTF-8", "Content-Disposition": 'attachment; filename="tema.duzlem-tema.json"' } });
}
