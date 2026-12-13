import { apiUser, sorgu, yanit } from "@/lib/api-auth";
import { urunKaydet, urunListe } from "@/lib/urun-api";

/** Orijinal GET /api/products?start=&length=&draw=&<süzgeçler> → {status, data:{data, recordsTotal, recordsFiltered, draw}} */
export async function GET(req: Request) {
  const { u, r } = await apiUser("products.view", "work_orders.create", "offers.create");
  return u ? Response.json(await urunListe(u.tenantId, sorgu(req))) : r;
}

/** Orijinal POST /api/products (Yeni / Farklı Kaydet) */
export async function POST(req: Request) {
  const { u, r } = await apiUser("products.create");
  if (!u) return r;
  const g = await req.json().catch(() => ({}));
  const s = await urunKaydet(u.tenantId, u.id, null, g && typeof g === "object" ? g : {});
  return yanit({ status: s.durum, json: s.json });
}
