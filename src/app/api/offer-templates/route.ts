import { apiUser, sorgu, yanit } from "@/lib/api-auth";
import { kaydet } from "@/lib/teklif-taslak-duzen";
import { teklifTaslakListe } from "@/lib/teklif-taslak-api";

/** Orijinal GET /api/offer-templates?start=&length=&search[value]=&draw= */
export async function GET(req: Request) {
  const { u, r } = await apiUser("offer_templates.view", "offers.create", "offers.update");
  return u ? Response.json(await teklifTaslakListe(u.tenantId, sorgu(req))) : r;
}

/** Orijinal POST /api/offer-templates (create / save-as) */
export async function POST(req: Request) {
  const { u, r } = await apiUser("offer_templates.create");
  if (!u) return r;
  return yanit(await kaydet(u, null, (await req.json().catch(() => ({}))) as Record<string, unknown>));
}
