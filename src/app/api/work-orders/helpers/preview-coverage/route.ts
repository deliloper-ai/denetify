import { apiUser } from "@/lib/api-auth";
import { personelDepartman, urunDepartman } from "@/lib/hizli-is-emri";

type Govde = { items?: { product_id: number; name?: string; quantity?: number }[]; assigned_personnel?: { user_id: number }[] };
/** Orijinal POST /api/work-orders/helpers/preview-coverage: her hizmet için atanan personelden departmanı uyan var mı */
export async function POST(req: Request) {
  const { u, r } = await apiUser("work_orders.create", "work_orders.update");
  if (r) return r;
  const b = (await req.json().catch(() => ({}))) as Govde;
  const kalemler = (b.items ?? []).filter((k) => Number(k.product_id) > 0);
  const secili = new Set((b.assigned_personnel ?? []).map((p) => Number(p.user_id)));
  const [urunler, kisiler] = await Promise.all([urunDepartman(kalemler.map((k) => Number(k.product_id))), personelDepartman(u.tenantId)]);
  const atanan = kisiler.filter((k) => secili.has(k.id));
  const matrix = kalemler.map((k, index) => {
    const d = urunler.get(Number(k.product_id));
    const assignments = atanan.map((p) => ({ user_id: p.id, name: p.name, status: d && p.depts.has(d.dept) ? "match" : p.depts.size ? "mismatch" : "no_dept" }));
    const match = assignments.filter((a) => a.status === "match").length;
    return { index, product_id: Number(k.product_id), name: k.name ?? "", quantity: Number(k.quantity) || 1, department_id: d?.dept ?? null, department_name: d?.deptName ?? null,
      covered: match > 0, match_count: match, no_dept_count: assignments.filter((a) => a.status === "no_dept").length, mismatch_count: assignments.filter((a) => a.status === "mismatch").length,
      assignments, reason: match > 0 ? null : "Atanan personelden bu hizmetin departmanında olan yok." };
  });
  return Response.json({ success: true, data: { matrix } });
}
