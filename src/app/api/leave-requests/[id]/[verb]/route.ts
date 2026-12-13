import { getCurrentUser } from "@/lib/auth/session";
import { leaveAction } from "@/lib/leaves";

/** Orijinal POST /api/leave-requests/{id}/approve|reject|cancel */
export async function POST(req: Request, ctx: RouteContext<"/api/leave-requests/[id]/[verb]">) {
  const u = await getCurrentUser();
  if (!u) return Response.json({ success: false, message: "Oturum süresi doldu." }, { status: 401 });
  const { id, verb } = await ctx.params;
  let note: string | undefined;
  try { note = ((await req.json()) as { note?: string }).note; } catch { note = undefined; }
  const r = await leaveAction(u, Number(id), verb, note);
  return Response.json(r.json, { status: r.status });
}
