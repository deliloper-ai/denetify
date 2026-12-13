import { apiUser, sorgu, yanit } from "@/lib/api-auth";
import { kayitKaydet, kayitListe } from "@/lib/devices";

/** Orijinal GET/POST /api/device-maintenance-records */
export async function GET(req: Request) {
  const { u, r } = await apiUser("devices.view");
  return u ? Response.json(await kayitListe(u, sorgu(req))) : r;
}
export async function POST(req: Request) {
  const { u, r } = await apiUser("devices.maintenance");
  return u ? yanit(await kayitKaydet(u, null, await req.formData())) : r;
}
