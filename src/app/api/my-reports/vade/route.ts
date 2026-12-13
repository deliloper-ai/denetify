import { apiUser, sorgu } from "@/lib/api-auth";
import { vadeListe, vadeOzet, vadeSatirlari } from "@/lib/portal/veri";

/** Orijinal GET /api/my-reports/vade (ozet=1 → yalnız kova sayıları) */
export async function GET(req: Request) {
  const { u, r } = await apiUser("my_reports.vade");
  if (!u) return r;
  const q = sorgu(req);
  if (q.ozet === "1") return Response.json({ success: true, ozet: vadeOzet(await vadeSatirlari(u)) });
  return Response.json(await vadeListe(u, q));
}
