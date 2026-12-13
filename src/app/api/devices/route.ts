import { apiUser, sorgu, yanit } from "@/lib/api-auth";
import { cihazKaydet, cihazListe } from "@/lib/devices";

/** Orijinal GET/POST /api/devices */
export async function GET(req: Request) {
  const { u, r } = await apiUser("devices.view", "reports.create", "reports.update");
  return u ? Response.json(await cihazListe(u, sorgu(req))) : r;
}
export async function POST(req: Request) {
  const { u, r } = await apiUser("devices.create");
  return u ? yanit(await cihazKaydet(u, null, await req.formData())) : r;
}
