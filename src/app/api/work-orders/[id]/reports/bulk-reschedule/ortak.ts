import { getCurrentUser } from "@/lib/auth/session";
import { bulkEditReports } from "@/app/(app)/admin/work-orders/actions";

/** Orijinal /api/work-orders/{id}/reports/bulk-reschedule(/preview) gövdesi → bulkEditReports */
export async function topluYanit(req: Request, idP: Promise<{ id: string }>, uygula: boolean) {
  const user = await getCurrentUser();
  if (!user || !(user.can("reports.update") || user.can("work_orders.update"))) return Response.json({ message: "Bu işlem için yetkiniz yok." }, { status: 403 });
  const id = Number((await idP).id);
  const b = (await req.json().catch(() => ({}))) as { report_ids?: unknown; inspection_start?: string; report_date?: string; next_inspection_date?: string; approver_user_id?: number };
  const ids = Array.isArray(b.report_ids) ? b.report_ids.map(Number).filter((n) => n > 0) : [];
  const res = await bulkEditReports(id, ids, {
    startAt: b.inspection_start || undefined, reportDate: b.report_date || undefined, nextDate: b.next_inspection_date || undefined,
    approverUserId: b.approver_user_id ? Number(b.approver_user_id) : undefined,
  }, uygula);
  if (res.error) return Response.json({ message: res.error, errors: { report_ids: [res.error] } }, { status: 422 });
  return Response.json(res);
}
