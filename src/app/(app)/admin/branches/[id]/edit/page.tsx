import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { companyChoices, loadBranch } from "@/lib/branches";
import { Crumbs } from "@/components/ui/page-header";
import { OrigHeader } from "@/components/ui/orig-header";
import { BranchForm } from "../../form";

export const metadata: Metadata = { title: "Şube Düzenle" };

export default async function Page({ params }: PageProps<"/admin/branches/[id]/edit">) {
  const user = await requirePerm("branches.update");
  const b = await loadBranch(user.tenantId, Number((await params).id));
  if (!b) notFound();
  const companies = await companyChoices(user.tenantId);
  return (
    <>
      <Crumbs items={[{ label: "Şubeler", href: "/admin/branches" }, { label: "Şube Düzenle" }]} />
      <div className="space-y-6">
        <OrigHeader title="Şube Düzenle" description={b.name} />
        <BranchForm companies={companies} init={{ id: b.id, companyId: b.companyId, name: b.name, code: b.code ?? "", sgk: b.sgkNo ?? "", phone: b.phone ?? "", email: b.email ?? "", postal: b.postalCode ?? "", city: b.city ?? "", district: b.district ?? "", address: b.address ?? "", active: b.isActive }} />
      </div>
    </>
  );
}
