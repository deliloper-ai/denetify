import { deny, labelData, stockUser } from "@/lib/label-stock";

/** Orijinal: GET /admin/label-stock/data?status=&page=&per_page=&f_code=&f_report=&f_user=&f_batch= */
export async function GET(req: Request) {
  const u = await stockUser();
  if (!u) return deny();
  return Response.json(await labelData(u, new URL(req.url).searchParams));
}
