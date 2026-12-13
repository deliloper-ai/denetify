import { getCurrentUser } from "@/lib/auth/session";
import { leaveExport } from "@/lib/leaves";

/** Orijinal GET /admin/leaves/export?tab=… → izinler-YYYYMMDD-HHMMSS.csv */
export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u) return new Response("Oturum süresi doldu.", { status: 401 });
  const csv = await leaveExport(u, Object.fromEntries(new URL(req.url).searchParams));
  const d = new Date(Date.now() + 3 * 36e5).toISOString();
  const ad = `izinler-${d.slice(0, 10).replace(/-/g, "")}-${d.slice(11, 19).replace(/:/g, "")}.csv`;
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=UTF-8", "Content-Disposition": `attachment; filename="${ad}"` } });
}
