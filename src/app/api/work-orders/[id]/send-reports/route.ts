import { getCurrentUser } from "@/lib/auth/session";
import { sendWorkOrderReports } from "@/app/(app)/admin/work-orders/actions";

/** Orijinal POST /api/work-orders/{id}/send-reports: { recipients, include_summary, kapsam: tumu|gonderilmemis, force } */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || !user.can("work_orders.send_reports")) return Response.json({ success: false, message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const id = Number((await ctx.params).id);
  const b = (await req.json().catch(() => ({}))) as { recipients?: unknown; include_summary?: unknown; kapsam?: unknown };
  const recipients = Array.isArray(b.recipients) ? b.recipients.filter((x): x is string => typeof x === "string" && !!x) : [];
  if (!recipients.length) return Response.json({ success: false, message: "En az bir alıcı e-posta adresi ekleyin.", errors: { recipients: ["En az bir alıcı e-posta adresi ekleyin."] } }, { status: 422 });
  const res = await sendWorkOrderReports([id], recipients, b.kapsam === "gonderilmemis", b.include_summary !== false);
  if ("error" in res && res.error) return Response.json({ success: false, message: res.error }, { status: 400 });
  return Response.json({ success: true, message: "message" in res ? res.message : "Raporlar başarıyla gönderildi." });
}
