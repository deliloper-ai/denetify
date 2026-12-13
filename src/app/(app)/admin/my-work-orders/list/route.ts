import { apiUser, sorgu } from "@/lib/api-auth";
import { isEmriListe } from "@/lib/portal/veri";

/** Orijinal GET /admin/my-work-orders/list (portal liste bileşeninin veri ucu) */
export async function GET(req: Request) {
  const { u, r } = await apiUser("my_work_orders.view");
  if (!u) return r;
  return Response.json(await isEmriListe(u, sorgu(req)));
}
