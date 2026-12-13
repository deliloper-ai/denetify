import { apiUser } from "@/lib/api-auth";
import { urunSablon } from "@/lib/urun-api";

/** Orijinal GET /api/products/import-template → urun-iceaktar-sablon.csv */
export async function GET() {
  const { u, r } = await apiUser("products.import", "products.create");
  if (!u) return r;
  return new Response(urunSablon(), { headers: { "Content-Type": "text/csv; charset=UTF-8", "Content-Disposition": "attachment; filename=urun-iceaktar-sablon.csv" } });
}
