import { getCurrentUser } from "@/lib/auth/session";
import { appealList } from "@/lib/appeals";

/** Orijinal GET /api/report-appeals */
export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ success: false, message: "Oturum süresi doldu." }, { status: 401 });
  if (!u.can("reports.handle_appeal")) return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  return Response.json(await appealList(u, Object.fromEntries(new URL(req.url).searchParams)));
}
