import { apiUser, sorgu, yanit } from "@/lib/api-auth";
import { dokumanEkle, dokumanListe } from "@/lib/dokuman-api";

/** Orijinal GET /api/documentations?page=&per_page=&search=&type=&is_active= (liste ve seçici) */
export async function GET(req: Request) {
  const { u, r } = await apiUser("documentations.view", "products.create", "products.update", "reports.create", "reports.update");
  return u ? Response.json(await dokumanListe(u.tenantId, sorgu(req))) : r;
}

/** Orijinal POST /api/documentations (multipart: name, type, description, is_active, file) */
export async function POST(req: Request) {
  const { u, r } = await apiUser("documentations.create");
  if (!u) return r;
  const s = await dokumanEkle(u.tenantId, u.id, await req.formData().catch(() => null));
  return yanit({ status: s.durum, json: s.json });
}
