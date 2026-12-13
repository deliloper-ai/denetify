import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { companyChoices } from "@/lib/branches";
import { Crumbs } from "@/components/ui/page-header";
import { OrigHeader } from "@/components/ui/orig-header";
import { BranchForm } from "../form";

export const metadata: Metadata = { title: "Yeni Şube" };

export default async function Page({ searchParams }: PageProps<"/admin/branches/create">) {
  const user = await requirePerm("branches.create");
  const companies = await companyChoices(user.tenantId);
  const cid = Number((await searchParams).company_id);
  const companyId = companies.some((c) => c.id === cid) ? cid : null;
  return (
    <>
      <Crumbs items={[{ label: "Şubeler", href: "/admin/branches" }, { label: "Yeni Şube" }]} />
      <div className="space-y-6">
        <OrigHeader title="Yeni Şube Ekle" description="Firmaya bağlı yeni bir şube oluşturun" />
        <BranchForm companies={companies} init={{ companyId, name: "", code: "", sgk: "", phone: "", email: "", postal: "", city: "", district: "", address: "", active: true }} />
      </div>
    </>
  );
}
