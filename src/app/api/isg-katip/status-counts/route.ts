import { apiUser } from "@/lib/api-auth";
import { durumSayilari } from "@/lib/isg-katip-api";

/** Orijinal GET /api/isg-katip/status-counts → {success, data:{all, devam_eden, …}} */
export async function GET() {
  const { u, r } = await apiUser("isg_katip.view");
  if (!u) return r;
  return Response.json({ success: true, data: await durumSayilari(u.tenantId) });
}
