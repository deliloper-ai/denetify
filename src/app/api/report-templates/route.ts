import { apiUser, sorgu } from "@/lib/api-auth";
import { raporTaslakListe } from "@/lib/rapor-taslak-api";

/** Orijinal GET /api/report-templates?start=&length=&search[value]=&is_active=&draw= */
export async function GET(req: Request) {
  const { u, r } = await apiUser("report_templates.view");
  return u ? Response.json(await raporTaslakListe(u.tenantId, sorgu(req))) : r;
}
