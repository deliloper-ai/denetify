import { getCurrentUser } from "@/lib/auth/session";
import { appealGet } from "@/lib/appeals";

/** Orijinal GET /api/report-appeals/{id} */
export async function GET(_req: Request, ctx: RouteContext<"/api/report-appeals/[id]">) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ success: false, message: "Oturum süresi doldu." }, { status: 401 });
  const a = u.can("reports.handle_appeal") ? await appealGet(u, Number((await ctx.params).id)) : null;
  if (!a) return Response.json({ success: false, message: "İtiraz bulunamadı veya erişim yok." }, { status: 404 });
  return Response.json({ success: true, data: a });
}
