import { deny, stockUser, voidLabels } from "@/lib/label-stock";

/** Orijinal: POST /admin/label-stock/void {ids} — yalnız boş etiketler iptal edilir */
export async function POST(req: Request) {
  const u = await stockUser();
  if (!u) return deny();
  const { ids } = (await req.json().catch(() => ({}))) as { ids?: unknown };
  return Response.json(await voidLabels(u, Array.isArray(ids) ? ids.map(Number).filter((n) => n > 0).slice(0, 1000) : []));
}
