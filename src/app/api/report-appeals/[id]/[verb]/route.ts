import { getCurrentUser } from "@/lib/auth/session";
import { appealAction } from "@/lib/appeals";

/** POST /api/report-appeals/{id}/{accept|dismiss|resolve} */
export async function POST(req: Request, ctx: RouteContext<"/api/report-appeals/[id]/[verb]">) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ success: false, message: "Oturum süresi doldu." }, { status: 401 });
  if (!u.can("reports.handle_appeal")) return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const { id, verb } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const r = await appealAction(u, Number(id), verb, body ?? {});
  return Response.json(r.json, { status: r.status });
}
