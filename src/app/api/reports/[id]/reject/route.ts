import { apiUser } from "@/lib/api-auth";
import { reddet } from "@/lib/offline/eylem";
export async function PATCH(req: Request, ctx: RouteContext<"/api/reports/[id]/reject">) { void req; const { u, r } = await apiUser(); return u ? reddet(Number((await ctx.params).id), req) : r; }
