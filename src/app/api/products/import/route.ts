import { apiUser, yanit } from "@/lib/api-auth";
import { urunIceAktar } from "@/lib/urun-api";

/** Orijinal POST /api/products/import (file, duplicate=skip|update, dry_run=1) */
export async function POST(req: Request) {
  const { u, r } = await apiUser("products.import", "products.create");
  if (!u) return r;
  const s = await urunIceAktar(u.tenantId, u.id, await req.formData().catch(() => null));
  return yanit({ status: s.durum, json: s.json });
}
