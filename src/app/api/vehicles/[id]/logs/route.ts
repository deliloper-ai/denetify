import { apiUser, yanit } from "@/lib/api-auth";
import { kayitEkle, kayitlar } from "@/lib/vehicles";

export async function GET(_req: Request, ctx: RouteContext<"/api/vehicles/[id]/logs">) {
  const { u, r } = await apiUser("vehicles.logs", "vehicles.view");
  return u ? Response.json({ success: true, data: await kayitlar(u, Number((await ctx.params).id)) }) : r;
}
export async function POST(req: Request, ctx: RouteContext<"/api/vehicles/[id]/logs">) {
  const { u, r } = await apiUser("vehicles.logs");
  return u ? yanit(await kayitEkle(u, Number((await ctx.params).id), await req.formData())) : r;
}
