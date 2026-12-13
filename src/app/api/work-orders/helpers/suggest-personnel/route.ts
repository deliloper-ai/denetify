import { apiUser } from "@/lib/api-auth";
import { gecerliSozlesme, personelDepartman, sayiDizisi, urunDepartman } from "@/lib/hizli-is-emri";

/** Orijinal GET /api/work-orders/helpers/suggest-personnel?company_id&product_ids[]&max: departmanı hizmetlerle en çok eşleşen personel */
export async function GET(req: Request) {
  const { u, r } = await apiUser("work_orders.create", "work_orders.update");
  if (r) return r;
  const q = new URL(req.url).searchParams;
  const firma = Number(q.get("company_id")), en = Math.min(20, Math.max(1, Number(q.get("max")) || 6));
  const urunler = await urunDepartman(sayiDizisi(q.getAll("product_ids[]")));
  const kisiler = await personelDepartman(u.tenantId);
  const aday = kisiler.map((k) => ({ ...k, match_count: [...urunler.values()].filter((p) => k.depts.has(p.dept)).length })).filter((k) => k.match_count > 0)
    .sort((a, b) => b.match_count - a.match_count || a.name.localeCompare(b.name, "tr")).slice(0, en);
  const data = await Promise.all(aday.map(async (k, i) => ({ id: k.id, name: k.name, email: null, has_valid_contract: !!(firma && (await gecerliSozlesme(u.tenantId, k.id, firma))), match_count: k.match_count, priority: i + 1 })));
  return Response.json({ success: true, data });
}
