import { apiUser } from "@/lib/api-auth";
import { raporOzeti } from "@/lib/portal/veri";

/** Orijinal GET /api/my-reports/stats */
export async function GET() {
  const { u, r } = await apiUser("my_reports.view");
  if (!u) return r;
  return Response.json({ success: true, data: await raporOzeti(u) });
}
