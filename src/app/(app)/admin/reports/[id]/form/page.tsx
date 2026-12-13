import { notFound, redirect } from "next/navigation";
import { KirintiAdi } from "@/components/shell/kirinti";
import { requirePerm } from "@/lib/auth/session";
import { loadReport } from "@/lib/reports";
import { formYuku } from "@/lib/rapor-form-api";
import { RAPOR_FORM_HTML } from "@/components/rapor-form/sablon";
import { RaporForm } from "@/components/rapor-form/form";

export const metadata = { title: "Rapor Doldur" };

/* Orijinal /admin/reports/{id}/form: Blade gövdesi + reports-form.js (birebir). Veri window.__DZP ile verilir:
   k1 rapor, k2 hazır cevap değerleri, k3 cihazlar, k4 dokümanlar, k5 rapor no (id), k6–k9 dönüş adresleri, k10 kullanıcı, k11 karekodlar,
   k12 onaylı raporu revize ederek düzenleyebilir mi (reports.revise). */
export default async function Page({ params }: PageProps<"/admin/reports/[id]/form">) {
  const user = await requirePerm("reports.create", "reports.update");
  const id = Number((await params).id);
  const d = await loadReport({ id, tenantId: user.tenantId });
  if (!d) notFound();
  const { r } = d;
  if (r.status === "pending" || !d.version) redirect(`/admin/reports/${id}`);
  if (r.assignedUserId && r.assignedUserId !== user.id && !user.can("reports.view")) notFound();
  const yuk = await formYuku(user, d);
  const dzp = {
    k1: yuk.data, k2: yuk.resolved_defaults, k3: yuk.devices, k4: yuk.documentations, k5: String(id),
    k6: "/admin/reports/my-pending", k7: "/admin/reports", k8: "/admin/reports/my-pending", k9: "/admin/reports/my",
    k10: user.id, k11: d.labels.map((l) => ({ id: l.id, code: l.code })), k12: user.can("reports.revise"),
  };
  return (
    <>
      <KirintiAdi ad={r.no} />
      <RaporForm id={id} html={RAPOR_FORM_HTML.replace("__GERI__", "/admin/reports/my")} dzp={dzp} />
    </>
  );
}
