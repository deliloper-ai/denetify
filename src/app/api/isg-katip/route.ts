import { apiUser } from "@/lib/api-auth";
import { sozlesmeListesi } from "@/lib/isg-katip-api";

/** Orijinal GET /api/isg-katip?start&length&draw&…filtreler&status → DataTables yanıtı */
export async function GET(req: Request) {
  const { u, r } = await apiUser("isg_katip.view");
  if (!u) return r;
  return Response.json(await sozlesmeListesi(u.tenantId, new URL(req.url).searchParams));
}
