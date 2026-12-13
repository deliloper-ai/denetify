import { apiUser, yanit } from "@/lib/api-auth";
import { kayitSil } from "@/lib/vehicles";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/vehicles/[id]/logs/[lid]">) {
  const { u, r } = await apiUser("vehicles.logs");
  const p = await ctx.params;
  return u ? yanit(await kayitSil(u, Number(p.id), Number(p.lid))) : r;
}
