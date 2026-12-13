import { getCurrentUser, portalOturumuUzat } from "@/lib/auth/session";
import { PORTAL_SURE_MS } from "@/lib/auth/impersonation";

/** Orijinal POST /api/portal-sessions/ping: etkin portal oturumunu 60 dk uzatır; oturum bittiyse 204 (sayfa yenilenir) */
export async function POST() {
  const u = await getCurrentUser();
  if (!u?.impersonatorId) return new Response(null, { status: 204 });
  if (!(await portalOturumuUzat(PORTAL_SURE_MS))) return new Response(null, { status: 204 });
  return Response.json({ success: true, bitis: Math.floor((Date.now() + PORTAL_SURE_MS) / 1000) });
}
