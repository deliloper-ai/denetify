import { apiUser, sorgu, yanit } from "@/lib/api-auth";
import { rolEkle, rolListe } from "@/lib/rol-api";

/** Orijinal GET /api/roles?start=&length=&search[value]=&is_active= */
export async function GET(req: Request) {
  const { u, r } = await apiUser("roles.view");
  return u ? Response.json(await rolListe(u.tenantId, sorgu(req))) : r;
}

/** Orijinal POST /api/roles (JSON: name, slug, description, is_active, permissions[id]) */
export async function POST(req: Request) {
  const { u, r } = await apiUser("roles.create");
  if (!u) return r;
  { const s = await rolEkle(u.tenantId, u.id, await req.json().catch(() => ({}))); return yanit({ status: s.durum, json: s.json }); }
}
