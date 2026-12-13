import { apiUser, yanit } from "@/lib/api-auth";
import { dokumanSil } from "@/lib/dokuman-api";

/** Orijinal DELETE /api/documentations/{id} */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/documentations/[id]">) {
  const { u, r } = await apiUser("documentations.delete");
  if (!u) return r;
  const s = await dokumanSil(u.tenantId, u.id, Number((await ctx.params).id));
  return yanit({ status: s.durum, json: s.json });
}
