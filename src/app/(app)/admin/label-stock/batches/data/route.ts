import { batchData, deny, stockUser } from "@/lib/label-stock";

/** Orijinal: GET /admin/label-stock/batches/data?page=&per_page=&f_q=&f_date=&f_creator= */
export async function GET(req: Request) {
  const u = await stockUser();
  if (!u) return deny();
  return Response.json(await batchData(u, new URL(req.url).searchParams));
}
