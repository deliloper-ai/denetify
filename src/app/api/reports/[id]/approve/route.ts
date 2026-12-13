import { apiUser } from "@/lib/api-auth";
import { onayla } from "@/lib/offline/eylem";
export async function PATCH(req: Request, ctx: RouteContext<"/api/reports/[id]/approve">) { void req; const { u, r } = await apiUser(); return u ? onayla(Number((await ctx.params).id)) : r; }
