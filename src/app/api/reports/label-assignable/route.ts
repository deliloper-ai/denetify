import { getCurrentUser } from "@/lib/auth/session";
import { assignableReports } from "@/lib/label-stock";

/** Orijinal: GET /api/reports/label-assignable?q= → son raporlar ya da arama sonuçları */
export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ message: "Oturum gerekli." }, { status: 401 });
  return Response.json(await assignableReports(u, (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 100)));
}
