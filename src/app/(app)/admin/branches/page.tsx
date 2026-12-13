import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { companyChoices } from "@/lib/branches";
import { Crumbs } from "@/components/ui/page-header";
import { OrigHeader } from "@/components/ui/orig-header";
import { BranchList } from "./list";

export const metadata: Metadata = { title: "Şubeler" };

export default async function Page() {
  const user = await requirePerm("branches.view");
  const companies = await companyChoices(user.tenantId);
  return (
    <>
      <Crumbs items={[{ label: "Şubeler" }]} />
      <div className="space-y-6">
        <OrigHeader title="Şube Yönetimi" description="Firma şubelerini yönetin ve bilgilerini düzenleyin" action={user.can("branches.create") && { href: "/admin/branches/create", label: "Yeni Şube Ekle" }} />
        <BranchList companies={companies} can={{ update: user.can("branches.update"), delete: user.can("branches.delete") }} />
      </div>
    </>
  );
}
