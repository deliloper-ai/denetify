import { apiUser, sorgu, yanit } from "@/lib/api-auth";
import { aracKaydet, aracListe } from "@/lib/vehicles";

/** Orijinal GET/POST /api/vehicles */
export async function GET(req: Request) {
  const { u, r } = await apiUser("vehicles.view");
  return u ? Response.json(await aracListe(u, sorgu(req))) : r;
}
export async function POST(req: Request) {
  const { u, r } = await apiUser("vehicles.create");
  return u ? yanit(await aracKaydet(u, null, await req.formData())) : r;
}
