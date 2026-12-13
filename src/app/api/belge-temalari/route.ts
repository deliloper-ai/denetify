import { apiUser, yanit } from "@/lib/api-auth";
import * as D from "@/lib/teklif-taslak-duzen";
const YAZ = ["offer_templates.create", "offer_templates.update"];
const govde = async (r: Request) => (await r.json().catch(() => ({}))) as Record<string, unknown>;
/** Orijinal GET /api/belge-temalari?tur= · POST {tur, ad, veri} */
export async function GET(req: Request) {
  const { u, r } = await apiUser(); if (!u) return r;
  return yanit(await D.temaListe(u.tenantId, new URL(req.url).searchParams.get("tur") ?? "teklif"));
}
export async function POST(req: Request) {
  const { u, r } = await apiUser(...YAZ, "report_templates.create", "report_templates.update"); if (!u) return r;
  return yanit(await D.temaEkle(u, await govde(req)));
}
