import { getCurrentUser } from "@/lib/auth/session";
import { makaleler } from "@/lib/yardim";

/** Orijinal GET /api/help/articles?page&per_page&search&category → {success, data:{articles, pagination}} */
export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ success: false, message: "Oturum süresi doldu." }, { status: 401 });
  const p = new URL(req.url).searchParams;
  const data = await makaleler(u.tenantId, {
    page: Number(p.get("page")) || 1, per_page: Number(p.get("per_page")) || 12,
    search: p.get("search") ?? "", category: p.get("category") ?? "",
  });
  return Response.json({ success: true, data });
}
