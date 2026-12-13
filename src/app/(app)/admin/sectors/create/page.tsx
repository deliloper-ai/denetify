import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { OrigHeader } from "@/components/ui/orig-header";
import { SectorForm } from "../form";

export const metadata: Metadata = { title: "Yeni Sektör Ekle" };

/** Orijinal /admin/sectors/create */
export default async function Page() {
  await requirePerm("sectors.all");
  return (
    <>
      <Crumbs items={[{ label: "Firmalar", href: "/admin/companies", muted: true }, { label: "Sektör", href: "/admin/sectors", muted: true }, { label: "Yeni Sektör Ekle" }]} />
      <div className="space-y-6">
        <OrigHeader title="Yeni Sektör Ekle" description="Sisteme yeni sektör ekleyin" back="/admin/sectors" />
        <div><SectorForm id={null} init={{ name: "", slug: "", description: "", is_active: true }} /></div>
      </div>
    </>
  );
}
