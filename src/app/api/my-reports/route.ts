import { apiUser, sorgu } from "@/lib/api-auth";
import { raporListe } from "@/lib/portal/veri";

/** Orijinal GET /api/my-reports */
export async function GET(req: Request) {
  const { u, r } = await apiUser("my_reports.view");
  if (!u) return r;
  return Response.json(await raporListe(u, sorgu(req)));
}
