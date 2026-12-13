import { apiUser } from "@/lib/api-auth";
import { gorselYukle } from "@/lib/offline/eylem";
export async function POST(req: Request, ctx: RouteContext<"/api/reports/[id]/upload-images">) { void req; const { u, r } = await apiUser(); return u ? gorselYukle(u, Number((await ctx.params).id), req) : r; }
