import { apiUser } from "@/lib/api-auth";
import { ayril } from "@/lib/offline/eylem";
export async function PATCH(req: Request, ctx: RouteContext<"/api/reports/[id]/leave">) { void req; const { u, r } = await apiUser(); return u ? ayril(u, Number((await ctx.params).id), req) : r; }
