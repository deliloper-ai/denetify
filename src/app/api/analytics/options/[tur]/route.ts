import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { analizSecenek } from "@/lib/analytics";

/** Orijinal GET /api/analytics/options/{sectors|companies|users|products} */
export async function GET(req: Request, ctx: RouteContext<"/api/analytics/options/[tur]">) {
  const user = await requireUser();
  if (!user.can("analytics.view")) return NextResponse.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const u = new URL(req.url);
  const data = await analizSecenek(user.tenantId, (await ctx.params).tur, u.searchParams.get("search") ?? "", Number(u.searchParams.get("per_page") ?? 20));
  if (!data) return NextResponse.json({ success: false, message: "Bulunamadı" }, { status: 404 });
  return NextResponse.json({ success: true, data });
}
