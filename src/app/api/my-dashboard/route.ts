import { apiUser } from "@/lib/api-auth";
import { panoVerisi } from "@/lib/portal/veri";

/** Orijinal GET /api/my-dashboard (firma yetkilisi gösterge paneli kartları) */
export async function GET() {
  const { u, r } = await apiUser("dashboard.view");
  if (!u) return r;
  if (u.kind !== "company") return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  return Response.json({ success: true, data: await panoVerisi(u) });
}
