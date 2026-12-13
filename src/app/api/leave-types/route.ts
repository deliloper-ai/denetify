import { getCurrentUser } from "@/lib/auth/session";
import { leaveTypes } from "@/lib/leaves";

/** Orijinal GET /api/leave-types(?only_active=1) */
export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ success: false, message: "Oturum süresi doldu." }, { status: 401 });
  return Response.json({ success: true, data: await leaveTypes(u.tenantId, new URL(req.url).searchParams.get("only_active") === "1") });
}
