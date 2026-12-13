import { apiUser, sorgu } from "@/lib/api-auth";
import { teklifListe } from "@/lib/portal/veri";

/** Orijinal GET /api/my-offers */
export async function GET(req: Request) {
  const { u, r } = await apiUser("offers.view_own");
  if (!u) return r;
  return Response.json(await teklifListe(u, sorgu(req)));
}
