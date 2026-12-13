import { apiUser } from "@/lib/api-auth";
import { baslat } from "@/lib/offline/eylem";
export async function POST(req: Request, ctx: RouteContext<"/api/reports/[id]/start">) { void req; const { u, r } = await apiUser(); return u ? baslat(u, Number((await ctx.params).id), req) : r; }
