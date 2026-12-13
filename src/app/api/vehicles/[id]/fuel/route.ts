import { apiUser, yanit } from "@/lib/api-auth";
import { yakitEkle, yakitlar } from "@/lib/vehicles";

export async function GET(_req: Request, ctx: RouteContext<"/api/vehicles/[id]/fuel">) {
  const { u, r } = await apiUser("vehicles.fuel.view");
  return u ? Response.json({ success: true, data: await yakitlar(u, Number((await ctx.params).id)) }) : r;
}
export async function POST(req: Request, ctx: RouteContext<"/api/vehicles/[id]/fuel">) {
  const { u, r } = await apiUser("vehicles.fuel.manage");
  return u ? yanit(await yakitEkle(u, Number((await ctx.params).id), await req.formData())) : r;
}
