import { getCurrentUser } from "@/lib/auth/session";
import { leaveCreate, leaveRequests } from "@/lib/leaves";

/** Orijinal GET/POST /api/leave-requests */
export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ success: false, message: "Oturum süresi doldu." }, { status: 401 });
  if (!u.can("leaves.view_own") && !u.can("leaves.manage")) return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  return Response.json(await leaveRequests(u, Object.fromEntries(new URL(req.url).searchParams)));
}

export async function POST(req: Request) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ success: false, message: "Oturum süresi doldu." }, { status: 401 });
  const r = await leaveCreate(u, await req.formData());
  return Response.json(r.json, { status: r.status });
}
