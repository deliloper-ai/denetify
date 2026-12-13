import { apiUser, yanit } from "@/lib/api-auth";
import { aracGetir, aracKaydet, aracSil } from "@/lib/vehicles";

/** Orijinal GET / POST (güncelleme) / DELETE /api/vehicles/{id} */
export async function GET(_req: Request, ctx: RouteContext<"/api/vehicles/[id]">) {
  const { u, r } = await apiUser("vehicles.view");
  if (!u) return r;
  const v = await aracGetir(u, Number((await ctx.params).id));
  return v ? Response.json({ success: true, data: v }) : Response.json({ message: "Aradığınız sayfa bulunamadı." }, { status: 404 });
}
export async function POST(req: Request, ctx: RouteContext<"/api/vehicles/[id]">) {
  const { u, r } = await apiUser("vehicles.update");
  return u ? yanit(await aracKaydet(u, Number((await ctx.params).id), await req.formData())) : r;
}
export const PUT = POST;
export async function DELETE(_req: Request, ctx: RouteContext<"/api/vehicles/[id]">) {
  const { u, r } = await apiUser("vehicles.delete");
  return u ? yanit(await aracSil(u, Number((await ctx.params).id))) : r;
}
