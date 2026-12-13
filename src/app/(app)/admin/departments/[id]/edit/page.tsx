import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { deptGet } from "@/lib/departments";
import { DepartmentForm } from "../../form";
import { DeptHead } from "../../head";

export const metadata: Metadata = { title: "Departman Düzenle" };

/** Orijinal /admin/departments/{id}/edit */
export default async function Page({ params }: PageProps<"/admin/departments/[id]/edit">) {
  const user = await requirePerm("departments.update");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const r = await deptGet(user.tenantId, id);
  if (!r) notFound();
  const { d } = r;
  return (
    <>
      <Crumbs items={[{ label: "Departmanlar", href: "/admin/departments", muted: true }, { label: d.name }, { label: "Düzenle" }]} />
      <div id="alert-container" className="mb-4" />
      <div className="space-y-6">
        <DeptHead icon="edit" title="Departman Düzenle">
          <p className="text-text-secondary mt-1" id="dept-header-name"><span className="font-bold text-blue-600 dark:text-blue-400">{d.name}</span> departmanını düzenliyorsunuz</p>
        </DeptHead>
        <DepartmentForm dept={{
          id: d.id, name: d.name, code: d.code, description: d.description, is_active: d.isActive,
          manager: d.managerId && r.mName ? { id: d.managerId, name: r.mName, email: r.mEmail ?? "" } : null,
          backup_manager: d.deputyId && r.bName ? { id: d.deputyId, name: r.bName } : null,
        }} />
      </div>
    </>
  );
}
