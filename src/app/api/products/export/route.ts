import { apiUser, sorgu } from "@/lib/api-auth";
import { urunCsv } from "@/lib/urun-api";

/** Orijinal GET /api/products/export?<süzgeçler> → noktalı virgüllü UTF-8 CSV */
export async function GET(req: Request) {
  const { u, r } = await apiUser("products.export", "products.view");
  if (!u) return r;
  const { metin, ad } = await urunCsv(u.tenantId, sorgu(req));
  return new Response(metin, { headers: { "Content-Type": "text/csv; charset=UTF-8", "Content-Disposition": `attachment; filename=${ad}` } });
}
