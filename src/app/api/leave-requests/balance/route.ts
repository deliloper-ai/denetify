import { getCurrentUser } from "@/lib/auth/session";
import { leaveBalance } from "@/lib/leave-balance";

/** Orijinal GET /api/leave-requests/balance(?user_id=) */
export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ success: false, message: "Oturum süresi doldu." }, { status: 401 });
  const q = new URL(req.url).searchParams.get("user_id");
  const uid = q && /^\d+$/.test(q) && (u.can("leaves.manage") || Number(q) === u.id) ? Number(q) : u.id;
  return Response.json({ success: true, data: await leaveBalance(u.tenantId, uid) });
}
