import { requirePerm } from "@/lib/auth/session";
import { sectorOptions } from "@/lib/queries";
import { Crumbs } from "@/components/ui/page-header";
import { OrigHeader } from "@/components/ui/orig-header";
import { CompanyCreateForm } from "./create-form";

export const metadata = { title: "Yeni Firma Ekle" };

/** Orijinal /admin/companies/create — Genel Bilgiler | Muhasebe + İletişim + Yetkili (POST /api/companies) */
export default async function Page() {
  const user = await requirePerm("companies.create");
  const sectors = (await sectorOptions(user.tenantId)).map((s) => ({ id: s.value, name: s.label }));
  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: "Yeni Firma Ekle" }]} />
      <div className="space-y-6">
        <OrigHeader title="Yeni Firma Ekle" description="Sisteme yeni firma ekleyin" back="/admin/companies" />
        <CompanyCreateForm sectors={sectors} canSector={user.can("sectors.all")} />
      </div>
    </>
  );
}
