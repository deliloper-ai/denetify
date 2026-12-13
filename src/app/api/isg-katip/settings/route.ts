import { apiUser } from "@/lib/api-auth";
import { ayarlarGetir, ayarlarKaydet } from "@/lib/isg-katip-api";

/** Orijinal GET /api/isg-katip/settings → {success, data:{matches, departments, last_equipment_sync}} */
export async function GET() {
  const { u, r } = await apiUser("isg_katip.settings");
  if (!u) return r;
  return Response.json({ success: true, data: await ayarlarGetir(u.tenantId) });
}
/** Orijinal PUT /api/isg-katip/settings {matches:[{id, department_ids}]} */
export async function PUT(req: Request) {
  const { u, r } = await apiUser("isg_katip.settings");
  if (!u) return r;
  const s = await ayarlarKaydet(u.tenantId, u.id, await req.json().catch(() => null));
  return Response.json(s.json, { status: s.durum });
}
