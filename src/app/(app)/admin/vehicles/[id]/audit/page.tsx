import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { aracGetir } from "@/lib/vehicles";
import { Crumbs } from "@/components/ui/page-header";
import { History } from "@/components/history";

export const metadata = { title: "Araç İşlem Geçmişi" };

export default async function Page({ params }: PageProps<"/admin/vehicles/[id]/audit">) {
  const user = await requirePerm("vehicles.audit");
  const v = await aracGetir(user, Number((await params).id));
  if (!v) notFound();
  return (
    <>
      <Crumbs items={[{ label: "Araçlar", href: "/admin/vehicles" }, { label: v.plate_number, href: `/admin/vehicles/${v.id}` }, { label: "İşlem Geçmişi" }]} />
      <div className="space-y-6">
        <div className="bg-surface-0 shadow rounded-lg p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">Araç işlem geçmişi</p>
          <h1 className="text-2xl font-bold text-text-primary flex items-center"> <i className="material-icons mr-2 text-[32px] leading-none text-brand-600 shrink-0" aria-hidden="true">history</i> {v.plate_number} </h1>
          <p className="text-text-secondary mt-1 font-medium">{[v.brand, v.model, v.model_year].filter(Boolean).join(" ")}</p>
        </div>
        <History tenantId={user.tenantId} entityType="vehicle" entityId={v.id} />
      </div>
    </>
  );
}
