import { getCurrentUser } from "@/lib/auth/session";
import { staffOptions } from "@/lib/queries";

/** Orijinal /api/work-orders/helpers/personnel: Toplu Rapor Düzenle → "Onaylayacak kullanıcı" listesi */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.kind === "company") return Response.json({ success: false, message: "Yetkisiz" }, { status: 403 });
  const rows = await staffOptions(user.tenantId);
  return Response.json({ success: true, data: rows.map((r) => ({ id: r.value, name: r.label })) });
}
