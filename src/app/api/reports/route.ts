import { apiUser } from "@/lib/api-auth";
import { raporListesi } from "@/lib/rapor-form-api";

/** Orijinal GET /api/reports?mine=1&work_order_id=&start=&length=&draw= */
export async function GET(req: Request) {
  const a = await apiUser("reports.view", "reports.view_own", "reports.create");
  return "r" in a ? a.r : raporListesi(a.u, req);
}
