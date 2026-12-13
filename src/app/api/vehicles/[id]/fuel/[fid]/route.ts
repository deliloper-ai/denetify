import { apiUser, yanit } from "@/lib/api-auth";
import { yakitSil } from "@/lib/vehicles";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/vehicles/[id]/fuel/[fid]">) {
  const { u, r } = await apiUser("vehicles.fuel.manage");
  const p = await ctx.params;
  return u ? yanit(await yakitSil(u, Number(p.id), Number(p.fid))) : r;
}
