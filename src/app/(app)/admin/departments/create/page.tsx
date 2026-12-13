import type { Metadata } from "next";
import { requirePerm } from "@/lib/auth/session";
import { Crumbs } from "@/components/ui/page-header";
import { DepartmentForm } from "../form";
import { DeptHead } from "../head";

export const metadata: Metadata = { title: "Yeni Departman Ekle" };

/** Orijinal /admin/departments/create */
export default async function Page() {
  await requirePerm("departments.create");
  return (
    <>
      <Crumbs items={[{ label: "Departmanlar", href: "/admin/departments", muted: true }, { label: "Yeni Departman" }]} />
      <div id="alert-container" className="mb-4" />
      <div className="space-y-6">
        <DeptHead icon="add_circle" title="Yeni Departman Ekle"><p className="text-text-secondary mt-1">Kullanıcılar için yeni bir çalışma birimi tanımlayın</p></DeptHead>
        <DepartmentForm />
      </div>
    </>
  );
}
